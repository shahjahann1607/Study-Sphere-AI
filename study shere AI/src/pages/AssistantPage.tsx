import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Code2,
  Copy,
  FileText,
  GraduationCap,
  ImagePlus,
  MessageSquarePlus,
  Paperclip,
  Pin,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api, streamAiChat } from '../lib/api';
import { MarkdownRenderer } from '../components/MarkdownRenderer';
import type { AiConversation, AiMessage, AiMode } from '../types';

const MODES: { id: AiMode; label: string; desc: string }[] = [
  { id: 'explainer', label: 'Deep Explainer', desc: 'Intuition + formal structure' },
  { id: 'tutor', label: 'Socratic Tutor', desc: 'Step-by-step guided thinking' },
  { id: 'coder', label: 'Code Mentor', desc: 'Algorithms, debugging & complexity' },
  { id: 'quiz', label: 'Exam Coach', desc: 'Practice questions & rubrics' },
  { id: 'summarizer', label: 'Note Synthesizer', desc: 'Flashcards & key takeaways' },
];

const SUGGESTED_PROMPTS = [
  {
    title: 'My Exam Readiness',
    prompt: 'What are my upcoming exams, when are they, and what topics should I study tonight?',
    mode: 'tutor' as AiMode,
  },
  {
    title: 'My Assignment Plan',
    prompt: 'Review my current assignments and due dates, and build my priority plan for this week.',
    mode: 'explainer' as AiMode,
  },
  {
    title: 'About Me & Goals',
    prompt: 'Summarize my academic profile, GPA, enrolled courses, and personal goals.',
    mode: 'summarizer' as AiMode,
  },
  {
    title: 'Quiz On My Notes',
    prompt: 'Generate 3 practice questions based on my saved CS 329 and MATH 241 study notes.',
    mode: 'quiz' as AiMode,
  },
];

export const AssistantPage: React.FC = () => {
  const { workspace, refreshWorkspace, notify, aiPrefill, setAiPrefill } = useApp();
  const [conversations, setConversations] = useState<AiConversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<number | null>(null);
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);

  const [input, setInput] = useState('');
  const [mode, setMode] = useState<AiMode>('explainer');
  const [streaming, setStreaming] = useState(false);
  const [searchConv, setSearchConv] = useState('');
  const [copiedMsgId, setCopiedMsgId] = useState<number | null>(null);

  // Context & optional image attachment
  const [contextMenuOpen, setContextMenuOpen] = useState(false);
  const [attachedContext, setAttachedContext] = useState<{
    type: 'note' | 'exam' | 'assignment';
    id: number;
    label: string;
  } | null>(null);
  const [attachedImage, setAttachedImage] = useState<{ name: string; dataUrl: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const bottomRef = useRef<HTMLDivElement>(null);

  // Sync conversation list
  useEffect(() => {
    api
      .listConversations()
      .then(({ conversations: list }) => {
        setConversations(list);
        if (list.length > 0 && activeConvId === null && !aiPrefill) {
          setActiveConvId(list[0].id);
        }
      })
      .catch(() => {});
  }, []);

  // Handle prefill from Dashboard / Notes / Exams / Command Palette
  useEffect(() => {
    if (!aiPrefill) return;
    if (aiPrefill.prompt) setInput(aiPrefill.prompt);
    if (aiPrefill.mode) setMode(aiPrefill.mode as AiMode);
    if (aiPrefill.contextType && aiPrefill.contextId && aiPrefill.contextLabel) {
      setAttachedContext({
        type: aiPrefill.contextType,
        id: aiPrefill.contextId,
        label: aiPrefill.contextLabel,
      });
    }
    setActiveConvId(null);
    setMessages([]);
    setAiPrefill(null);
  }, [aiPrefill, setAiPrefill]);

  // Load messages when conversation switches
  useEffect(() => {
    if (!activeConvId) {
      return;
    }
    setLoadingMsgs(true);
    api
      .getMessages(activeConvId)
      .then(({ conversation, messages: msgs }) => {
        setMessages(msgs);
        if (conversation.mode) setMode(conversation.mode as AiMode);
      })
      .catch(() => {})
      .finally(() => setLoadingMsgs(false));
  }, [activeConvId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streaming]);

  const filteredConversations = useMemo(() => {
    const q = searchConv.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => c.title.toLowerCase().includes(q));
  }, [conversations, searchConv]);

  const handleNewChat = () => {
    setActiveConvId(null);
    setMessages([]);
    setInput('');
  };

  const handleDeleteConv = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    await api.deleteConversation(id);
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeConvId === id) {
      setActiveConvId(null);
      setMessages([]);
    }
    notify('Conversation deleted', 'info');
  };

  const handleTogglePin = async (c: AiConversation, e: React.MouseEvent) => {
    e.stopPropagation();
    const { conversation } = await api.updateConversation(c.id, { pinned: c.pinned ? 0 : 1 });
    setConversations((prev) =>
      prev
        .map((item) => (item.id === c.id ? conversation : item))
        .sort((a, b) => b.pinned - a.pinned || b.updated_at.localeCompare(a.updated_at))
    );
  };

  const handleCopyMessage = async (msg: AiMessage) => {
    await navigator.clipboard.writeText(msg.content);
    setCopiedMsgId(msg.id);
    notify('Response copied to clipboard', 'success');
    setTimeout(() => setCopiedMsgId(null), 1800);
  };

  const handleSend = async (overridePrompt?: string, overrideMode?: AiMode) => {
    const text = (overridePrompt ?? input).trim();
    const activeMode = overrideMode ?? mode;
    if (!text || streaming) return;

    setInput('');
    setStreaming(true);

    const tempUserId = Date.now();
    const tempAssistantId = tempUserId + 1;
    const contextLabel = attachedContext?.label || '';

    setMessages((prev) => [
      ...prev,
      {
        id: tempUserId,
        conversation_id: activeConvId || 0,
        role: 'user',
        content: text,
        context_label: contextLabel,
        created_at: new Date().toISOString(),
      },
      {
        id: tempAssistantId,
        conversation_id: activeConvId || 0,
        role: 'assistant',
        content: '',
        context_label: contextLabel,
        created_at: new Date().toISOString(),
      },
    ]);

    try {
      let resolvedConvId = activeConvId;
      const imagePayload = attachedImage?.dataUrl;
      setAttachedImage(null);
      await streamAiChat(
        {
          conversationId: activeConvId,
          message: text,
          mode: activeMode,
          contextType: attachedContext?.type,
          contextId: attachedContext?.id,
          imageDataUrl: imagePayload,
        },
        {
          onMeta: (meta) => {
            resolvedConvId = meta.conversationId;
            if (!activeConvId) {
              setActiveConvId(meta.conversationId);
            }
          },
          onToken: (tok) => {
            setMessages((prev) =>
              prev.map((m) => (m.id === tempAssistantId ? { ...m, content: m.content + tok } : m))
            );
          },
          onDone: async (done) => {
            if (done.scopeStatus === 'blocked') {
              notify('Query outside your personal academic scope was blocked', 'info');
            }
            const { conversations: updatedList } = await api.listConversations();
            setConversations(updatedList);
            if (resolvedConvId) {
              const { messages: savedMsgs } = await api.getMessages(resolvedConvId);
              setMessages(savedMsgs);
            }
            refreshWorkspace();
          },
        }
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to reach AI Assistant', 'error');
      setMessages((prev) => prev.filter((m) => m.id !== tempAssistantId));
    } finally {
      setStreaming(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12" style={{ minHeight: 'calc(100vh - 135px)' }}>
      {/* Conversation History Sidebar */}
      <aside className="glass-panel flex flex-col rounded-2xl p-4 lg:col-span-3">
        <button
          type="button"
          onClick={handleNewChat}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white shadow-[0_8px_22px_-6px_rgba(124,58,237,0.75)] transition hover:bg-violet-500"
        >
          <MessageSquarePlus className="h-4 w-4" />
          New Study Thread
        </button>

        <div className="mt-3 flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2">
          <Search className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <input
            value={searchConv}
            onChange={(e) => setSearchConv(e.target.value)}
            placeholder="Search history..."
            className="w-full bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
        </div>

        <div className="mt-3 flex-1 space-y-1.5 overflow-y-auto pr-1 max-h-[540px]">
          {filteredConversations.map((c) => {
            const isActive = c.id === activeConvId;
            return (
              <div
                key={c.id}
                onClick={() => setActiveConvId(c.id)}
                className={`group flex cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs transition ${
                  isActive
                    ? 'border border-violet-500/40 bg-violet-500/15 text-[var(--text-primary)]'
                    : 'border border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{c.title}</p>
                  <p className="mt-0.5 text-[10px] capitalize text-[var(--text-muted)]">{c.mode} mode</p>
                </div>
                <div className="flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
                  <button
                    type="button"
                    onClick={(e) => handleTogglePin(c, e)}
                    className={`rounded p-1 hover:bg-[var(--bg-surface-solid)] ${
                      c.pinned ? 'text-sky-400 opacity-100' : 'text-[var(--text-muted)]'
                    }`}
                    title="Pin thread"
                  >
                    <Pin className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleDeleteConv(c.id, e)}
                    className="rounded p-1 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-400"
                    title="Delete thread"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })}
          {filteredConversations.length === 0 && (
            <p className="py-8 text-center text-xs text-[var(--text-muted)]">No saved conversations yet.</p>
          )}
        </div>
      </aside>

      {/* Main AI Chat Canvas */}
      <section className="glass-panel flex flex-col justify-between rounded-2xl p-4 sm:p-6 lg:col-span-9">
        {/* Top Mode & Context Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/15 text-violet-400">
              <Sparkles className="h-4.5 w-4.5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                  StudySphere AI Copilot
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
                  <ShieldCheck className="h-3 w-3" />
                  Personal Context Guard
                </span>
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">
                {MODES.find((m) => m.id === mode)?.desc} · Scoped strictly to your profile &amp; academics
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition ${
                  mode === m.id
                    ? 'bg-violet-600 text-white shadow-sm'
                    : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Messages Feed */}
        <div className="my-4 flex-1 space-y-5 overflow-y-auto pr-1 max-h-[540px]">
          {loadingMsgs ? (
            <div className="space-y-4">
              <div className="skeleton-box h-14 w-2/3 rounded-2xl" />
              <div className="skeleton-box h-32 w-4/5 rounded-2xl" />
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-8 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-violet-500/30 bg-violet-500/10 text-violet-400">
                <Sparkles className="h-6 w-6" />
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-[var(--text-primary)]">
                What are we mastering today?
              </h3>
              <p className="mt-1 max-w-md text-xs text-[var(--text-secondary)]">
                Ask conceptual questions, paste code to debug, or attach a Study Note / Exam syllabus below for
                personalized tutoring.
              </p>

              <div className="mt-6 grid w-full max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2">
                {SUGGESTED_PROMPTS.map((sp) => (
                  <button
                    key={sp.title}
                    type="button"
                    onClick={() => {
                      setMode(sp.mode);
                      handleSend(sp.prompt, sp.mode);
                    }}
                    className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5 text-left transition hover:border-violet-500/45"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-sky-400">
                      <span>{sp.title}</span>
                      <Code2 className="h-3.5 w-3.5 text-violet-400" />
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-xs text-[var(--text-secondary)]">{sp.prompt}</p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div key={msg.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[90%] sm:max-w-[82%] rounded-2xl p-4 ${
                      isUser
                        ? 'border border-violet-500/35 bg-violet-600/18 text-[var(--text-primary)]'
                        : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                    }`}
                  >
                    <div className="mb-2 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-mono text-[10px] font-bold uppercase tracking-wider ${
                            isUser ? 'text-violet-300' : 'text-sky-400'
                          }`}
                        >
                          {isUser ? 'You' : 'StudySphere AI'}
                        </span>
                        {msg.context_label && (
                          <span className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface-solid)] px-2 py-0.5 text-[10px] text-[var(--text-muted)]">
                            {msg.context_label}
                          </span>
                        )}
                      </div>

                      {!isUser && msg.content && (
                        <button
                          type="button"
                          onClick={() => handleCopyMessage(msg)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface-solid)] px-2 py-1 text-[10.5px] font-medium text-[var(--text-secondary)] transition hover:border-violet-500/40 hover:text-[var(--text-primary)]"
                        >
                          {copiedMsgId === msg.id ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-400" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              Copy response
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    {isUser ? (
                      <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-primary)]">
                        {msg.content}
                      </p>
                    ) : msg.content ? (
                      <div>
                        <MarkdownRenderer
                          content={msg.content}
                          onCopySuccess={(m) => notify(m, 'success')}
                        />
                        {streaming && msg.id === messages[messages.length - 1]?.id && (
                          <span className="ml-1 inline-block h-4 w-1.5 animate-pulse bg-violet-400 align-middle" />
                        )}
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 py-1 text-xs text-sky-400">
                        <span className="h-2 w-2 animate-ping rounded-full bg-violet-400" />
                        <span>Synthesizing academic explanation...</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Context & Input Composer */}
        <div className="relative space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {attachedContext && (
              <div className="inline-flex items-center gap-2 rounded-xl border border-sky-400/35 bg-sky-500/10 px-3 py-1.5 text-xs text-sky-300">
                <Paperclip className="h-3.5 w-3.5" />
                <span>Context: {attachedContext.label}</span>
                <button
                  type="button"
                  onClick={() => setAttachedContext(null)}
                  className="rounded p-0.5 hover:bg-sky-500/20"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}
            {attachedImage && (
              <div className="inline-flex items-center gap-2 rounded-xl border border-violet-400/35 bg-violet-500/10 px-3 py-1.5 text-xs text-violet-300">
                <ImagePlus className="h-3.5 w-3.5" />
                <span className="max-w-[180px] truncate">{attachedImage.name}</span>
                <button
                  type="button"
                  onClick={() => setAttachedImage(null)}
                  className="rounded p-0.5 hover:bg-violet-500/20"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}
          </div>

          {contextMenuOpen && (
            <div className="glass-panel-elevated absolute bottom-16 left-0 z-20 w-80 max-h-64 overflow-y-auto rounded-2xl p-3 shadow-2xl">
              <div className="mb-2 flex items-center justify-between text-xs font-semibold text-[var(--text-primary)]">
                <span>Attach Academic Context</span>
                <button type="button" onClick={() => setContextMenuOpen(false)}>
                  <X className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                </button>
              </div>
              <div className="space-y-1">
                {(workspace?.notes || []).slice(0, 4).map((n) => (
                  <button
                    key={`n-${n.id}`}
                    type="button"
                    onClick={() => {
                      setAttachedContext({ type: 'note', id: n.id, label: `Note · ${n.course_code}: ${n.title}` });
                      setContextMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-violet-500/10"
                  >
                    <BookOpen className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                    <span className="truncate">{n.course_code}: {n.title}</span>
                  </button>
                ))}
                {(workspace?.exams || []).slice(0, 3).map((ex) => (
                  <button
                    key={`e-${ex.id}`}
                    type="button"
                    onClick={() => {
                      setAttachedContext({ type: 'exam', id: ex.id, label: `Exam · ${ex.course_code}: ${ex.title}` });
                      setContextMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-violet-500/10"
                  >
                    <GraduationCap className="h-3.5 w-3.5 shrink-0 text-violet-400" />
                    <span className="truncate">{ex.course_code}: {ex.title}</span>
                  </button>
                ))}
                {(workspace?.assignments || []).slice(0, 3).map((as) => (
                  <button
                    key={`a-${as.id}`}
                    type="button"
                    onClick={() => {
                      setAttachedContext({ type: 'assignment', id: as.id, label: `Task · ${as.course_code}: ${as.title}` });
                      setContextMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-violet-500/10"
                  >
                    <FileText className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <span className="truncate">{as.course_code}: {as.title}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-end gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2 focus-within:border-violet-500/60"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                if (file.size > 1_800_000) {
                  notify('Image must be under 1.8 MB', 'error');
                  return;
                }
                const reader = new FileReader();
                reader.onload = () => {
                  if (typeof reader.result === 'string') {
                    setAttachedImage({ name: file.name, dataUrl: reader.result });
                  }
                };
                reader.readAsDataURL(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => setContextMenuOpen((v) => !v)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] text-[var(--text-secondary)] transition hover:border-sky-400/50 hover:text-sky-400"
              title="Attach Note, Exam, or Assignment"
            >
              <Paperclip className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] text-[var(--text-secondary)] transition hover:border-violet-400/50 hover:text-violet-400"
              title="Attach Study Image (PNG/JPG/WEBP)"
            >
              <ImagePlus className="h-4 w-4" />
            </button>
            <textarea
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Ask a question, paste code, or press Enter to send..."
              className="max-h-32 flex-1 resize-none bg-transparent px-2 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={streaming || !input.trim()}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-violet-600 px-4 text-xs font-semibold text-white shadow-md transition hover:bg-violet-500 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              Send
            </button>
          </form>
        </div>
      </section>
    </div>
  );
};
