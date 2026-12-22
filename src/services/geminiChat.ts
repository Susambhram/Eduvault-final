import { AssistantPersona, ChatMessage, GeminiChatModel } from '../types/eduvault';

export interface StreamGeminiChatOptions {
  messages: Array<Pick<ChatMessage, 'role' | 'content' | 'isError'>>;
  persona: AssistantPersona;
  model: GeminiChatModel;
  subjectContext?: string;
  catalogSummary?: string;
  onChunk: (accumulatedText: string) => void;
  signal?: AbortSignal;
}

export async function streamGeminiChat({
  messages,
  persona,
  model,
  subjectContext,
  catalogSummary,
  onChunk,
  signal,
}: StreamGeminiChatOptions): Promise<{ text: string; model: GeminiChatModel }> {
  const payloadMessages = messages
    .filter((m) => !m.isError && m.content.trim().length > 0)
    .map((m) => ({ role: m.role, content: m.content }));

  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: payloadMessages,
      persona,
      model,
      subjectContext,
      catalogSummary,
    }),
    signal,
  });

  const contentType = res.headers.get('content-type') || '';
  if (!res.ok || !contentType.includes('text/event-stream') || !res.body) {
    let errText = `Chat service failed with status ${res.status}.`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data?.error) errText = data.error;
    } catch {
      // Ignore JSON parse fallback
    }
    throw new Error(errText);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';
  let sawDone = false;
  let resolvedModel: GeminiChatModel = model;

  const processBlock = (block: string) => {
    const dataLines = block
      .split('\n')
      .filter((l) => l.startsWith('data:'))
      .map((l) => l.slice(5).trim())
      .filter(Boolean);
    if (dataLines.length === 0) return;

    const jsonStr = dataLines.join('\n');
    let parsed: { type?: string; text?: string; error?: string; model?: GeminiChatModel };
    try {
      parsed = JSON.parse(jsonStr);
    } catch {
      return;
    }

    if (parsed.type === 'chunk' && typeof parsed.text === 'string') {
      fullText += parsed.text;
      onChunk(fullText);
    } else if (parsed.type === 'error') {
      throw new Error(parsed.error || 'Gemini failed to generate a response.');
    } else if (parsed.type === 'done') {
      sawDone = true;
      if (parsed.model) resolvedModel = parsed.model;
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    buffer = buffer.replace(/\r\n/g, '\n');

    const events = buffer.split('\n\n');
    buffer = events.pop() ?? '';

    for (const block of events) {
      processBlock(block);
    }
  }

  buffer += decoder.decode();
  buffer = buffer.replace(/\r\n/g, '\n').trim();
  if (buffer) {
    for (const block of buffer.split('\n\n')) {
      processBlock(block);
    }
  }

  if (!fullText && !sawDone) {
    throw new Error('The AI stream closed unexpectedly before returning a response. Please try again.');
  }

  return { text: fullText, model: resolvedModel };
}
