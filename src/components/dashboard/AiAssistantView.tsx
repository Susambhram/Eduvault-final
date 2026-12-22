import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Bot,
  Check,
  Code2,
  Copy,
  GraduationCap,
  Send,
  Sparkles,
  Trash2,
  User,
  Zap,
} from 'lucide-react';
import { useEduVault } from '../../context/EduVaultContext';
import { streamGeminiChat } from '../../services/geminiChat';
import { AssistantPersona, ChatMessage, GeminiChatModel } from '../../types/eduvault';

const STUDENT_PERSONAS: Array<{
  id: Extract<AssistantPersona, 'student-tutor' | 'student-lab' | 'student-viva'>;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'student-tutor',
    label: 'Syllabus Tutor',
    description: 'Step-by-step concepts & derivations',
    icon: BookOpen,
  },
  {
    id: 'student-lab',
    label: 'C Lab Debugger',
    description: 'Memory traces, pointers & ANSI C',
    icon: Code2,
  },
  {
    id: 'student-viva',
    label: 'Viva Coach',
    description: 'Oral exam answers & follow-up drills',
    icon: GraduationCap,
  },
];

export const AiAssistantView: React.FC = () => {
  const {
    appData,
    allResources,
    assignments,
    chatMessages,
    setChatMessages,
    persistChatMessage,
    clearChat,
  } = useEduVault();
  const {
    suggestedPrompts: AI_SUGGESTED_PROMPTS,
    subjects: SUBJECTS,
    projectContext,
    aiConfig,
  } = appData;
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [persona, setPersona] = useState<
    Extract<AssistantPersona, 'student-tutor' | 'student-lab' | 'student-viva'>
  >('student-tutor');
  const [model, setModel] = useState<GeminiChatModel>(aiConfig.defaultAiModel);
  const [subjectFocus, setSubjectFocus] = useState<string>('All');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const modelChoices = useMemo(() => {
    const entries: Array<{ id: GeminiChatModel; label: string; isFast: boolean }> = [
      { id: aiConfig.defaultAiModel, label: `Standard · ${aiConfig.defaultAiModel}`, isFast: false },
    ];
    if (aiConfig.fastAiModel !== aiConfig.defaultAiModel) {
      entries.push({
        id: aiConfig.fastAiModel,
        label: `Fast · ${aiConfig.fastAiModel}`,
        isFast: true,
      });
    }
    return entries;
  }, [aiConfig.defaultAiModel, aiConfig.fastAiModel]);

  useEffect(() => {
    setModel((prev) =>
      prev === aiConfig.defaultAiModel || prev === aiConfig.fastAiModel
        ? prev
        : aiConfig.defaultAiModel,
    );
  }, [aiConfig.defaultAiModel, aiConfig.fastAiModel]);

  const catalogSummary = useMemo(() => {
    const subs = SUBJECTS.map((s) => `${s.code}: ${s.name}`).join(', ');
    const titles = allResources
      .slice(0, 10)
      .map((r) => `${r.subjectCode} [${r.category}] ${r.title}`)
      .join('; ');
    const tasks = assignments
      .slice(0, 5)
      .map((a) => `${a.subjectCode} ${a.title} (Due ${a.dueDate})`)
      .join('; ');
    return `Institution: ${projectContext.institution} (${projectContext.cohort}). Subjects: ${subs}. Recent resources: ${titles}. Active assignments: ${tasks}.`;
  }, [SUBJECTS, allResources, assignments, projectContext]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, isStreaming]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard restricted
    }
  };

  const sendPrompt = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isStreaming || !aiConfig.aiEnabled) return;

    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: nowTime,
    };

    const assistantId = `msg-a-${Date.now() + 1}`;
    const placeholderAssistant: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      timestamp: nowTime,
      model,
      persona,
      isPending: true,
    };

    const nextHistory = [...chatMessages, userMsg];
    setChatMessages([...nextHistory, placeholderAssistant]);
    setInput('');
    setIsStreaming(true);
    persistChatMessage('student', userMsg).catch((err) => {
      console.warn('Failed to persist user chat message:', err);
    });

    const subjectInfo =
      subjectFocus === 'All'
        ? `All ${projectContext.cohort} subjects`
        : (() => {
            const sub = SUBJECTS.find((s) => s.code === subjectFocus);
            return sub ? `${sub.code} — ${sub.name} (${sub.semester})` : subjectFocus;
          })();

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await streamGeminiChat({
        messages: nextHistory,
        persona,
        model,
        subjectContext: subjectInfo,
        catalogSummary,
        signal: controller.signal,
        onChunk: (accumulated) => {
          setChatMessages((prev) =>
            prev.map((m) => (m.id === assistantId ? { ...m, content: accumulated } : m)),
          );
        },
      });

      const { isPending: _pending, ...baseMsg } = placeholderAssistant;
      const completedMsg: ChatMessage = {
        ...baseMsg,
        content: result.text || 'No response text was returned by the model.',
        model: result.model,
      };
      setChatMessages((prev) =>
        prev.map((m) => (m.id === assistantId ? completedMsg : m)),
      );
      persistChatMessage('student', completedMsg).catch((err) => {
        console.warn('Failed to persist assistant chat message:', err);
      });
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      const errMsg =
        err instanceof Error ? err.message : 'Unable to reach Gemini assistant service.';
      setChatMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content: errMsg,
                isError: true,
                isPending: false,
              }
            : m,
        ),
      );
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendPrompt(input);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[var(--ev-hairline)] pb-5">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ev-forest)]">
            Gemini Multi-Turn Academic Tutor
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--ev-charcoal)]">
            AI Study Assistant
          </h1>
          <p className="text-sm text-[var(--ev-muted)]">
            Multi-turn syllabus tutor, C lab debugger, and viva coach synced to your Firebase profile.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            className="inline-flex p-1 bg-[var(--ev-surface)] border border-[var(--ev-hairline)]"
            role="group"
            aria-label="Gemini model mode"
          >
            {modelChoices.map((choice) => (
              <button
                key={choice.id}
                type="button"
                onClick={() => setModel(choice.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  model === choice.id
                    ? 'bg-[#151A17] text-[#D4F35E]'
                    : 'text-[var(--ev-muted)] hover:text-[var(--ev-charcoal)]'
                }`}
              >
                {choice.isFast ? (
                  <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{choice.label}</span>
              </button>
            ))}
          </div>

          {chatMessages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                abortRef.current?.abort();
                setIsStreaming(false);
                void clearChat();
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border border-[var(--ev-hairline-strong)] bg-[var(--ev-surface)] text-[var(--ev-charcoal)] hover:border-[var(--ev-copper)] hover:text-[var(--ev-copper)] transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear Thread</span>
            </button>
          )}
        </div>
      </div>

      {!aiConfig.aiEnabled && (
        <div
          role="status"
          className="p-4 border border-[var(--ev-copper)] bg-[var(--ev-copper)]/10 text-xs text-[var(--ev-charcoal)] flex items-center gap-2.5"
        >
          <AlertCircle className="w-4 h-4 text-[var(--ev-copper)] shrink-0" aria-hidden="true" />
          <span>AI Assistant is currently paused by the administrator. Existing chat history remains readable below.</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-4 space-y-5 bg-[#151A17] text-[#F5F2EA] p-6">
          <div className="space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#D4F35E]">
              Assistant Role
            </div>
            <div className="space-y-2">
              {STUDENT_PERSONAS.map((item) => {
                const Icon = item.icon;
                const active = persona === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPersona(item.id)}
                    className={`w-full text-left p-3 border transition-colors cursor-pointer flex items-start gap-3 ${
                      active
                        ? 'bg-[#D4F35E] text-[#151A17] border-[#D4F35E]'
                        : 'bg-[#1E2621] text-[#F5F2EA] border-[#F5F2EA]/12 hover:border-[#D4F35E]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <div className="text-xs font-bold">{item.label}</div>
                      <div
                        className={`text-[11px] mt-0.5 ${
                          active ? 'text-[#151A17]/80' : 'text-[#F5F2EA]/65'
                        }`}
                      >
                        {item.description}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-[#F5F2EA]/12">
            <label
              htmlFor="assistant-subject"
              className="block text-[11px] font-semibold uppercase tracking-wider text-[#F5F2EA]/65"
            >
              Subject Context
            </label>
            <select
              id="assistant-subject"
              value={subjectFocus}
              onChange={(e) => setSubjectFocus(e.target.value)}
              className="w-full px-3 py-2 bg-[#1E2621] border border-[#F5F2EA]/16 text-xs text-[#F5F2EA]"
            >
              <option value="All">All Configured Subjects</option>
              {SUBJECTS.map((sub) => (
                <option key={sub.code} value={sub.code}>
                  {sub.code} — {sub.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-[#F5F2EA]/12">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#D4F35E]">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Starter Prompts</span>
            </div>
            <div className="space-y-2">
              {AI_SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={isStreaming || !aiConfig.aiEnabled}
                  onClick={() => void sendPrompt(prompt)}
                  className="w-full text-left p-3 text-xs bg-[#1E2621] border border-[#F5F2EA]/12 hover:border-[#D4F35E] text-[#F5F2EA] disabled:opacity-50 transition-colors cursor-pointer leading-snug"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        </aside>

        <section
          aria-label="Gemini multi-turn study conversation"
          className="lg:col-span-8 border border-[var(--ev-hairline-strong)] bg-[var(--ev-surface-elevated)] flex flex-col min-h-[540px] max-h-[700px]"
        >
          <div className="px-5 py-3 bg-[var(--ev-surface)] border-b border-[var(--ev-hairline)] flex items-center justify-between text-xs text-[var(--ev-muted)]">
            <span>
              Active Role:{' '}
              <strong className="text-[var(--ev-charcoal)]">
                {STUDENT_PERSONAS.find((p) => p.id === persona)?.label}
              </strong>
              {subjectFocus !== 'All' ? ` · ${subjectFocus}` : ''}
            </span>
            <span className="font-mono text-[var(--ev-forest)]">{model}</span>
          </div>

          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
            {chatMessages.length === 0 ? (
              <div className="h-full min-h-[340px] flex flex-col items-center justify-center text-center px-4 space-y-4">
                <div className="w-12 h-12 bg-[#151A17] text-[#D4F35E] flex items-center justify-center">
                  <Bot className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="space-y-1.5 max-w-md">
                  <h2 className="font-display text-xl font-bold text-[var(--ev-charcoal)]">
                    Start a multi-turn Gemini study session
                  </h2>
                  <p className="text-sm text-[var(--ev-muted)]">
                    Ask questions across {SUBJECTS.map((s) => s.code).join(', ')}. Your study thread
                    persists in Cloud Firestore across Web and Android.
                  </p>
                </div>
              </div>
            ) : (
              chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex gap-3.5 ${
                    msg.role === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {msg.role === 'assistant' && (
                    <div
                      className={`w-8 h-8 flex items-center justify-center shrink-0 mt-0.5 ${
                        msg.isError
                          ? 'bg-[var(--ev-copper)] text-[#F5F2EA]'
                          : 'bg-[#151A17] text-[#D4F35E]'
                      }`}
                    >
                      {msg.isError ? (
                        <AlertCircle className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Bot className="w-4 h-4" aria-hidden="true" />
                      )}
                    </div>
                  )}

                  <div
                    className={`max-w-[85%] p-4 space-y-2.5 ${
                      msg.role === 'user'
                        ? 'bg-[#151A17] text-[#F5F2EA]'
                        : msg.isError
                          ? 'bg-[var(--ev-copper)]/14 border border-[var(--ev-copper)] text-[var(--ev-charcoal)]'
                          : 'bg-[var(--ev-surface)] border border-[var(--ev-hairline)] text-[var(--ev-charcoal)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-4 text-[11px] opacity-70">
                      <span className="font-semibold">
                        {msg.role === 'user'
                          ? 'You'
                          : msg.isError
                            ? 'Assistant Error'
                            : `EduVault Gemini${msg.model ? ` · ${msg.model}` : ''}`}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono tabular-nums">{msg.timestamp}</span>
                        {msg.role === 'assistant' && !msg.isError && msg.content && (
                          <button
                            type="button"
                            onClick={() => void handleCopy(msg.id, msg.content)}
                            aria-label="Copy response"
                            className="hover:text-[var(--ev-forest)] cursor-pointer"
                          >
                            {copiedId === msg.id ? (
                              <Check className="w-3.5 h-3.5 text-[var(--ev-forest)]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="text-sm whitespace-pre-wrap leading-relaxed">
                      {msg.content || (isStreaming ? 'Thinking...' : '')}
                    </div>
                  </div>

                  {msg.role === 'user' && (
                    <div className="w-8 h-8 bg-[var(--ev-forest)] text-[#FAF8F3] flex items-center justify-center shrink-0 mt-0.5">
                      <User className="w-4 h-4" aria-hidden="true" />
                    </div>
                  )}
                </div>
              ))
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={handleSubmit}
            className="p-4 bg-[var(--ev-surface)] border-t border-[var(--ev-hairline)] flex items-center gap-3"
          >
            <input
              type="text"
              value={input}
              disabled={!aiConfig.aiEnabled}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                aiConfig.aiEnabled
                  ? 'Ask a follow-up question or paste a C snippet...'
                  : 'AI Assistant is paused by administrator'
              }
              aria-label="Ask the Gemini study assistant"
              className="flex-1 px-4 py-3 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-sm text-[var(--ev-charcoal)] placeholder:text-[var(--ev-muted)] disabled:opacity-55"
            />
            <button
              type="submit"
              disabled={!input.trim() || isStreaming || !aiConfig.aiEnabled}
              className="inline-flex items-center gap-2 px-5 py-3 bg-[#151A17] text-[#D4F35E] text-xs font-semibold hover:bg-[#232b26] disabled:opacity-45 transition-colors cursor-pointer ev-tactile-btn"
            >
              <span>{isStreaming ? 'Streaming...' : 'Send'}</span>
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </form>
        </section>
      </div>
    </div>
  );
};
