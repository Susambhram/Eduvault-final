import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Bot, Check, Copy, Send, Trash2, User, X } from 'lucide-react';
import { useEduVault } from '../../context/EduVaultContext';
import { streamGeminiChat } from '../../services/geminiChat';
import { AssistantPersona, ChatMessage, GeminiChatModel } from '../../types/eduvault';

export const WorkspaceChatDrawer: React.FC = () => {
  const {
    appData,
    auth,
    allResources,
    chatDrawerOpen,
    setChatDrawerOpen,
    chatMessages,
    setChatMessages,
    clearChat,
    facultyChatMessages,
    setFacultyChatMessages,
    clearFacultyChat,
    persistChatMessage,
    previewResource,
  } = useEduVault();

  const isFaculty = auth.actualRole === 'faculty';
  const messages = isFaculty ? facultyChatMessages : chatMessages;
  const setMessages = isFaculty ? setFacultyChatMessages : setChatMessages;
  const clearThread = isFaculty ? clearFacultyChat : clearChat;
  const channel: 'student' | 'faculty' = isFaculty ? 'faculty' : 'student';
  const { aiConfig } = appData;

  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [model, setModel] = useState<GeminiChatModel>(aiConfig.defaultAiModel);
  const [studentPersona, setStudentPersona] = useState<
    Extract<AssistantPersona, 'student-tutor' | 'student-lab' | 'student-viva'>
  >('student-tutor');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const modelChoices = useMemo(() => {
    const ids: GeminiChatModel[] = [aiConfig.defaultAiModel];
    if (aiConfig.fastAiModel !== aiConfig.defaultAiModel) {
      ids.push(aiConfig.fastAiModel);
    }
    return ids;
  }, [aiConfig.defaultAiModel, aiConfig.fastAiModel]);

  useEffect(() => {
    setModel((prev) =>
      prev === aiConfig.defaultAiModel || prev === aiConfig.fastAiModel
        ? prev
        : aiConfig.defaultAiModel,
    );
  }, [aiConfig.defaultAiModel, aiConfig.fastAiModel]);

  const catalogSummary = useMemo(() => {
    const subs = appData.subjects.map((s) => `${s.code}: ${s.name}`).join(', ');
    const recent = allResources
      .slice(0, 8)
      .map((r) => `${r.subjectCode} ${r.title}`)
      .join('; ');
    return `${appData.projectContext.institution}. Subjects: ${subs}. Recent library entries: ${recent}.`;
  }, [appData.projectContext.institution, appData.subjects, allResources]);

  useEffect(() => {
    if (chatDrawerOpen) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isStreaming, chatDrawerOpen]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  useEffect(() => {
    if (!chatDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setChatDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [chatDrawerOpen, setChatDrawerOpen]);

  if (!chatDrawerOpen) return null;

  const activePersona: AssistantPersona = isFaculty ? 'faculty-copilot' : studentPersona;
  const quickChips = appData.suggestedPrompts.slice(0, 3);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Ignore clipboard failure
    }
  };

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isStreaming || !aiConfig.aiEnabled) return;

    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      id: `drw-u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: nowTime,
    };

    const assistantId = `drw-a-${Date.now() + 1}`;
    const placeholder: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      timestamp: nowTime,
      model,
      persona: activePersona,
      isPending: true,
    };

    const nextHistory = [...messages, userMsg];
    setMessages([...nextHistory, placeholder]);
    setInput('');
    setIsStreaming(true);
    persistChatMessage(channel, userMsg).catch((err) => {
      console.warn('Failed to persist drawer user message:', err);
    });

    const subjectContext = previewResource
      ? `${previewResource.subjectCode} (${previewResource.subjectName}) — Document: ${previewResource.title}`
      : isFaculty
        ? `Faculty Portal Curriculum Management (${appData.projectContext.department} · ${appData.projectContext.cohort})`
        : `Student Portal Study Workspace (${appData.projectContext.department} · ${appData.projectContext.cohort})`;

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await streamGeminiChat({
        messages: nextHistory,
        persona: activePersona,
        model,
        subjectContext,
        catalogSummary,
        signal: controller.signal,
        onChunk: (accumulated) => {
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantId ? { ...m, content: accumulated } : m)),
          );
        },
      });

      const { isPending: _pending, ...baseMsg } = placeholder;
      const finishedMsg: ChatMessage = {
        ...baseMsg,
        content: result.text || 'No response returned.',
        model: result.model,
      };
      setMessages((prev) =>
        prev.map((m) => (m.id === assistantId ? finishedMsg : m)),
      );
      persistChatMessage(channel, finishedMsg).catch((err) => {
        console.warn('Failed to persist drawer assistant message:', err);
      });
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      const errMsg = err instanceof Error ? err.message : 'Unable to reach Gemini assistant.';
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId ? { ...m, content: errMsg, isError: true, isPending: false } : m,
        ),
      );
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  return (
    <div
      className="fixed inset-y-0 right-0 z-[60] w-full max-w-md bg-[var(--ev-surface-elevated)] text-[var(--ev-charcoal)] border-l border-[var(--ev-hairline-strong)] shadow-2xl flex flex-col"
      role="dialog"
      aria-modal="false"
      aria-label={isFaculty ? 'Faculty Gemini Copilot' : 'Student Gemini Assistant'}
    >
      <div className="bg-[#151A17] text-[#F5F2EA] px-5 py-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-mono text-[#D4F35E] uppercase tracking-wider">
            {isFaculty ? 'Faculty Copilot · Gemini' : 'Study Assistant · Gemini'}
          </div>
          <h2 className="font-display text-base font-bold truncate">
            {isFaculty ? 'Curriculum & Notice Drafter' : 'Multi-Turn Study Helper'}
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                abortRef.current?.abort();
                setIsStreaming(false);
                void clearThread();
              }}
              aria-label="Clear conversation"
              className="w-8 h-8 inline-flex items-center justify-center border border-[#F5F2EA]/20 text-[#F5F2EA]/75 hover:text-[#B8734A] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setChatDrawerOpen(false)}
            aria-label="Close Gemini drawer"
            className="w-8 h-8 inline-flex items-center justify-center border border-[#F5F2EA]/20 text-[#F5F2EA] hover:text-[#D4F35E] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="px-4 py-2.5 bg-[var(--ev-surface)] border-b border-[var(--ev-hairline)] flex flex-wrap items-center justify-between gap-2 text-xs">
        {!isFaculty ? (
          <select
            aria-label="Assistant persona"
            value={studentPersona}
            onChange={(e) =>
              setStudentPersona(
                e.target.value as Extract<
                  AssistantPersona,
                  'student-tutor' | 'student-lab' | 'student-viva'
                >,
              )
            }
            className="px-2.5 py-1 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs font-medium text-[var(--ev-charcoal)]"
          >
            <option value="student-tutor">Role: Syllabus Tutor</option>
            <option value="student-lab">Role: C Lab Debugger</option>
            <option value="student-viva">Role: Viva Coach</option>
          </select>
        ) : (
          <span className="text-[11px] font-semibold text-[var(--ev-forest)]">
            Role: Faculty Curriculum Copilot
          </span>
        )}

        <select
          aria-label="Gemini model"
          value={model}
          onChange={(e) => setModel(e.target.value as GeminiChatModel)}
          className="px-2.5 py-1 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-[11px] font-mono text-[var(--ev-charcoal)]"
        >
          {modelChoices.map((id) => (
            <option key={id} value={id}>
              {id}
              {id === aiConfig.fastAiModel && modelChoices.length > 1 ? ' (Fast)' : ''}
            </option>
          ))}
        </select>
      </div>

      {!aiConfig.aiEnabled && (
        <div
          role="status"
          className="px-4 py-2.5 bg-[var(--ev-copper)]/12 border-b border-[var(--ev-copper)]/40 text-[11px] text-[var(--ev-charcoal)] flex items-center gap-2"
        >
          <AlertCircle className="w-3.5 h-3.5 text-[var(--ev-copper)] shrink-0" aria-hidden="true" />
          <span>AI Assistant is currently paused by the administrator.</span>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="space-y-4 py-6">
            <div className="p-4 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] space-y-1.5">
              <div className="text-xs font-semibold text-[var(--ev-charcoal)]">
                {isFaculty
                  ? 'Draft academic assignments, rubrics, and circulars'
                  : 'Ask quick questions without leaving your study flow'}
              </div>
              <p className="text-xs text-[var(--ev-muted)] leading-relaxed">
                {previewResource
                  ? `Currently viewing: ${previewResource.subjectCode} — ${previewResource.title}`
                  : 'Maintains multi-turn conversation synced to your Firebase profile.'}
              </p>
            </div>
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ev-muted)]">
                Quick Prompts
              </div>
              {quickChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={!aiConfig.aiEnabled || isStreaming}
                  onClick={() => void sendMessage(chip)}
                  className="w-full text-left p-3 text-xs bg-[var(--ev-surface)] border border-[var(--ev-hairline)] hover:border-[var(--ev-forest)] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'assistant' && (
                <div
                  className={`w-7 h-7 flex items-center justify-center shrink-0 mt-0.5 ${
                    msg.isError
                      ? 'bg-[var(--ev-copper)] text-[#F5F2EA]'
                      : 'bg-[#151A17] text-[#D4F35E]'
                  }`}
                >
                  {msg.isError ? (
                    <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Bot className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </div>
              )}

              <div
                className={`max-w-[85%] p-3 text-xs space-y-1.5 ${
                  msg.role === 'user'
                    ? 'bg-[#151A17] text-[#F5F2EA]'
                    : msg.isError
                      ? 'bg-[var(--ev-copper)]/14 border border-[var(--ev-copper)] text-[var(--ev-charcoal)]'
                      : 'bg-[var(--ev-surface)] border border-[var(--ev-hairline)] text-[var(--ev-charcoal)]'
                }`}
              >
                <div className="flex items-center justify-between gap-3 text-[10px] opacity-65">
                  <span className="font-semibold">
                    {msg.role === 'user' ? 'You' : msg.isError ? 'Error' : 'Gemini'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono tabular-nums">{msg.timestamp}</span>
                    {msg.role === 'assistant' && !msg.isError && msg.content && (
                      <button
                        type="button"
                        onClick={() => void handleCopy(msg.id, msg.content)}
                        aria-label="Copy message"
                        className="hover:text-[var(--ev-forest)] cursor-pointer"
                      >
                        {copiedId === msg.id ? (
                          <Check className="w-3 h-3 text-[var(--ev-forest)]" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
                <div className="whitespace-pre-wrap leading-relaxed">
                  {msg.content || (isStreaming ? 'Thinking...' : '')}
                </div>
              </div>

              {msg.role === 'user' && (
                <div className="w-7 h-7 bg-[var(--ev-forest)] text-[#FAF8F3] flex items-center justify-center shrink-0 mt-0.5">
                  <User className="w-3.5 h-3.5" aria-hidden="true" />
                </div>
              )}
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(input);
        }}
        className="p-3.5 bg-[var(--ev-surface)] border-t border-[var(--ev-hairline)] flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          disabled={!aiConfig.aiEnabled}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            !aiConfig.aiEnabled
              ? 'AI Assistant paused by admin'
              : isFaculty
                ? 'Draft assignment, rubric, or circular...'
                : 'Ask Gemini about syllabus or labs...'
          }
          aria-label="Ask Gemini in drawer"
          className="flex-1 px-3 py-2.5 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs text-[var(--ev-charcoal)] disabled:opacity-55"
        />
        <button
          type="submit"
          disabled={!input.trim() || isStreaming || !aiConfig.aiEnabled}
          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-[#151A17] text-[#D4F35E] text-xs font-semibold disabled:opacity-45 cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{isStreaming ? '...' : 'Send'}</span>
        </button>
      </form>
    </div>
  );
};
