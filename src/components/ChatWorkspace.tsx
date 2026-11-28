import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUp,
  Check,
  Copy,
  LogOut,
  Menu,
  MessageSquarePlus,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  RotateCcw,
  Search,
  Settings,
  Shield,
  Square,
  Sun,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { BrandMark } from './BrandMark.tsx';
import { MarkdownRenderer } from './MarkdownRenderer.tsx';
import { SettingsModal } from './SettingsModal.tsx';

interface ConversationItem {
  id: number;
  title: string;
  createdAt: string;
  updatedAt: string;
}

interface ChatMessageItem {
  id: number;
  conversationId: number;
  role: 'user' | 'assistant';
  content: string;
  modelUsed?: string | null;
  providerUsed?: string | null;
  feedbackRating?: 'helpful' | 'unhelpful' | null;
  createdAt: string;
}

interface ChatWorkspaceProps {
  onOpenAdmin: () => void;
  onGoHome: () => void;
}

const EXAMPLE_PROMPTS = [
  {
    title: 'Debug & Refactor Code',
    prompt:
      'Compare recursion vs. dynamic programming using memoization with a clean TypeScript Fibonacci example and time complexity table.',
  },
  {
    title: 'Explain Science Simply',
    prompt:
      'Explain how CRISPR-Cas9 gene editing works in plain language first, then break down the molecular steps.',
  },
  {
    title: 'Mathematical Reasoning',
    prompt:
      'Solve step by step: If a fair die is rolled twice, what is the probability that the sum is at least 9?',
  },
  {
    title: 'Structured Writing',
    prompt:
      'Draft a concise, persuasive 3-paragraph project proposal summary for building a campus sustainability tracker app.',
  },
];

function groupConversationsByDate(items: ConversationItem[]) {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const sevenDaysAgo = startOfToday - 7 * 24 * 60 * 60 * 1000;

  const today: ConversationItem[] = [];
  const week: ConversationItem[] = [];
  const older: ConversationItem[] = [];

  for (const item of items) {
    const ts = new Date(item.updatedAt).getTime();
    if (ts >= startOfToday) today.push(item);
    else if (ts >= sevenDaysAgo) week.push(item);
    else older.push(item);
  }

  return [
    { label: 'Today', items: today },
    { label: 'Previous 7 Days', items: week },
    { label: 'Older', items: older },
  ].filter((g) => g.items.length > 0);
}

export const ChatWorkspace: React.FC<ChatWorkspaceProps> = ({
  onOpenAdmin,
  onGoHome,
}) => {
  const { user, preferences, quota, brand, theme, setTheme, getAuthToken, logout } =
    useAuth();

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingConvos, setLoadingConvos] = useState(true);
  const [hasMoreConvos, setHasMoreConvos] = useState(false);

  const [activeConversationId, setActiveConversationId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [editingConvoId, setEditingConvoId] = useState<number | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const [inputText, setInputText] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [streamingAssistantText, setStreamingAssistantText] = useState('');
  const [copiedMessageId, setCopiedMessageId] = useState<number | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const maxChars = quota.maxInputChars || brand.maxInputChars || 8000;

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, streamingAssistantText, scrollToBottom]);

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [inputText]);

  const fetchConversations = useCallback(
    async (query = '', offset = 0, append = false) => {
      try {
        if (!append) setLoadingConvos(true);
        const token = await getAuthToken();
        if (!token) return;
        const params = new URLSearchParams({
          limit: '40',
          offset: String(offset),
        });
        if (query.trim()) params.set('q', query.trim());

        const res = await fetch(`/api/conversations?${params.toString()}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error('Failed to load conversations.');
        const data = await res.json();
        const list = (data.conversations || []) as ConversationItem[];
        setHasMoreConvos(list.length === 40);
        setConversations((prev) => (append ? [...prev, ...list] : list));
      } catch (err: unknown) {
        setErrorBanner(
          err instanceof Error ? err.message : 'Unable to load chat history.'
        );
      } finally {
        setLoadingConvos(false);
      }
    },
    [getAuthToken]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchConversations(searchQuery, 0, false);
    }, 180);
    return () => clearTimeout(timer);
  }, [searchQuery, fetchConversations]);

  const selectConversation = useCallback(
    async (conversationId: number) => {
      setActiveConversationId(conversationId);
      setMobileDrawerOpen(false);
      setErrorBanner(null);
      setLoadingMessages(true);

      try {
        const token = await getAuthToken();
        if (!token) return;
        const res = await fetch(`/api/conversations/${conversationId}/messages`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error('Unable to load conversation messages.');
        const data = await res.json();
        setMessages(data.messages || []);
      } catch (err: unknown) {
        setErrorBanner(
          err instanceof Error ? err.message : 'Failed to load messages.'
        );
      } finally {
        setLoadingMessages(false);
      }
    },
    [getAuthToken]
  );

  const handleNewChat = () => {
    if (streaming) {
      abortControllerRef.current?.abort();
    }
    setActiveConversationId(null);
    setMessages([]);
    setStreamingAssistantText('');
    setErrorBanner(null);
    setMobileDrawerOpen(false);
    textareaRef.current?.focus();
  };

  const handleRenameSubmit = async (convoId: number) => {
    const trimmed = editingTitle.trim();
    if (!trimmed) {
      setEditingConvoId(null);
      return;
    }
    try {
      const token = await getAuthToken();
      if (!token) return;
      const res = await fetch(`/api/conversations/${convoId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ title: trimmed }),
      });
      if (!res.ok) throw new Error('Failed to rename conversation.');
      const data = await res.json();
      setConversations((prev) =>
        prev.map((c) => (c.id === convoId ? data.conversation : c))
      );
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Rename failed.');
    } finally {
      setEditingConvoId(null);
    }
  };

  const handleDeleteConversation = async (convoId: number) => {
    try {
      const token = await getAuthToken();
      if (!token) return;
      const res = await fetch(`/api/conversations/${convoId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to delete conversation.');
      setConversations((prev) => prev.filter((c) => c.id !== convoId));
      if (activeConversationId === convoId) {
        setActiveConversationId(null);
        setMessages([]);
      }
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const streamChat = async (options: {
    prompt?: string;
    conversationId?: number | null;
    regenerateFromMessageId?: number;
  }) => {
    setErrorBanner(null);
    setStreaming(true);
    setStreamingAssistantText('');

    const controller = new AbortController();
    abortControllerRef.current = controller;

    // Optimistically add user message when not regenerating
    const tempUserId = -Date.now();
    if (options.prompt && !options.regenerateFromMessageId) {
      const optimisticUserMsg: ChatMessageItem = {
        id: tempUserId,
        conversationId: options.conversationId || 0,
        role: 'user',
        content: options.prompt,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, optimisticUserMsg]);
    } else if (options.regenerateFromMessageId) {
      setMessages((prev) =>
        prev.filter((m) => m.id < options.regenerateFromMessageId!)
      );
    }

    try {
      const token = await getAuthToken();
      if (!token) throw new Error('Your session expired. Please sign in again.');

      const res = await fetch('/api/chat/stream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          prompt: options.prompt,
          conversationId: options.conversationId ?? undefined,
          regenerateFromMessageId: options.regenerateFromMessageId,
        }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || `Request failed (${res.status})`);
      }

      if (!res.body) {
        throw new Error('Empty response stream from server.');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let currentEvent = 'message';
      let accumulated = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const rawLine of lines) {
          const line = rawLine.trimEnd();
          if (line.startsWith('event:')) {
            currentEvent = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            const rawData = line.slice(5).trim();
            if (!rawData) continue;
            try {
              const payload = JSON.parse(rawData);
              if (currentEvent === 'meta') {
                if (payload.conversationId) {
                  setActiveConversationId(payload.conversationId);
                }
                if (payload.userMessage) {
                  setMessages((prev) =>
                    prev.map((m) => (m.id === tempUserId ? payload.userMessage : m))
                  );
                }
              } else if (currentEvent === 'chunk') {
                accumulated += payload.text || '';
                if (preferences.streamResponses) {
                  setStreamingAssistantText(accumulated);
                }
              } else if (currentEvent === 'replace') {
                accumulated = payload.text || '';
                if (preferences.streamResponses) {
                  setStreamingAssistantText(accumulated);
                }
              } else if (currentEvent === 'error') {
                throw new Error(payload.error || 'AI generation failed.');
              } else if (currentEvent === 'done') {
                if (payload.assistantMessage) {
                  setMessages((prev) => [...prev, payload.assistantMessage]);
                }
                setStreamingAssistantText('');
                if (payload.conversation) {
                  setConversations((prev) => {
                    const exists = prev.some((c) => c.id === payload.conversation.id);
                    if (exists) {
                      return [
                        payload.conversation,
                        ...prev.filter((c) => c.id !== payload.conversation.id),
                      ];
                    }
                    return [payload.conversation, ...prev];
                  });
                } else {
                  void fetchConversations(searchQuery, 0, false);
                }
              }
            } catch (parseErr: unknown) {
              if (
                parseErr instanceof Error &&
                currentEvent === 'error'
              ) {
                throw parseErr;
              }
            }
          }
        }
      }
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        // User clicked Stop Generating; keep accumulated text cleanly if non-empty
      } else {
        const msg =
          err instanceof Error ? err.message : 'Unable to reach the AI assistant.';
        setErrorBanner(msg);
        // Remove optimistic empty state if nothing was saved
        setMessages((prev) => prev.filter((m) => m.id !== tempUserId));
      }
    } finally {
      setStreaming(false);
      setStreamingAssistantText('');
      abortControllerRef.current = null;
    }
  };

  const handleSend = async () => {
    const trimmed = inputText.trim();
    if (!trimmed || streaming) return;
    if (trimmed.length > maxChars) {
      setErrorBanner(`Message exceeds the ${maxChars.toLocaleString()} character limit.`);
      return;
    }
    setInputText('');
    await streamChat({
      prompt: trimmed,
      conversationId: activeConversationId,
    });
  };

  const handleStopGenerating = () => {
    abortControllerRef.current?.abort();
  };

  const handleRegenerate = async (assistantMessageId: number) => {
    if (streaming || !activeConversationId) return;
    await streamChat({
      conversationId: activeConversationId,
      regenerateFromMessageId: assistantMessageId,
    });
  };

  const handleCopyResponse = async (msgId: number, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMessageId(msgId);
      setTimeout(() => setCopiedMessageId(null), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleFeedback = async (
    messageId: number,
    rating: 'helpful' | 'unhelpful'
  ) => {
    if (!activeConversationId) return;
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, feedbackRating: rating } : m))
    );
    try {
      const token = await getAuthToken();
      if (!token) return;
      await fetch('/api/feedback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          conversationId: activeConversationId,
          messageId,
          rating,
        }),
      });
    } catch {
      // Non-blocking feedback error
    }
  };

  const groupedConversations = useMemo(
    () => groupConversationsByDate(conversations),
    [conversations]
  );

  const activeConversation = conversations.find((c) => c.id === activeConversationId);

  const renderSidebarContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col bg-slate-100/90 dark:bg-[#0E1117] border-r border-slate-200 dark:border-white/[0.08]">
      {/* Brand + Collapse */}
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-200/80 dark:border-white/[0.06]">
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-2.5 text-left cursor-pointer"
        >
          <BrandMark size={24} />
          <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white">
            {brand.brandName}
          </span>
        </button>

        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(false)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 dark:hover:bg-white/[0.06] cursor-pointer"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 dark:hover:bg-white/[0.06] cursor-pointer"
            aria-label="Collapse sidebar"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* New Chat & Search */}
      <div className="p-3 space-y-2.5">
        <button
          type="button"
          onClick={handleNewChat}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 px-3.5 py-2.5 text-sm font-medium text-white transition-colors cursor-pointer"
        >
          <MessageSquarePlus className="w-4 h-4" />
          <span>New Chat</span>
        </button>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search conversations..."
            className="w-full rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0B0D11] pl-8 pr-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          />
        </div>
      </div>

      {/* Chat History List */}
      <div className="flex-1 overflow-y-auto px-2.5 pb-3 space-y-4">
        {loadingConvos && conversations.length === 0 ? (
          <div className="space-y-2 px-2 pt-2">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-9 rounded-lg bg-slate-200/70 dark:bg-white/[0.04] animate-pulse"
              />
            ))}
          </div>
        ) : groupedConversations.length === 0 ? (
          <p className="px-3 pt-4 text-xs text-slate-500 dark:text-slate-400">
            {searchQuery.trim()
              ? 'No matching conversations found.'
              : 'No saved conversations yet. Start a new chat to begin.'}
          </p>
        ) : (
          groupedConversations.map((group) => (
            <div key={group.label}>
              <p className="px-2.5 mb-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {group.items.map((convo) => {
                  const isActive = convo.id === activeConversationId;
                  const isEditing = convo.id === editingConvoId;

                  return (
                    <div
                      key={convo.id}
                      className={`group flex items-center justify-between rounded-xl px-2.5 py-2 text-xs transition-colors ${
                        isActive
                          ? 'bg-white dark:bg-white/[0.08] text-slate-900 dark:text-white shadow-xs font-medium'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/[0.04]'
                      }`}
                    >
                      {isEditing ? (
                        <input
                          type="text"
                          autoFocus
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          onBlur={() => void handleRenameSubmit(convo.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void handleRenameSubmit(convo.id);
                            if (e.key === 'Escape') setEditingConvoId(null);
                          }}
                          className="w-full rounded bg-white dark:bg-[#0B0D11] px-2 py-0.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                        />
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => void selectConversation(convo.id)}
                            className="flex-1 truncate text-left pr-2 cursor-pointer"
                            title={convo.title}
                          >
                            {convo.title}
                          </button>
                          <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingConvoId(convo.id);
                                setEditingTitle(convo.title);
                              }}
                              className="rounded p-1 text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                              aria-label="Rename conversation"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleDeleteConversation(convo.id);
                              }}
                              className="rounded p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                              aria-label="Delete conversation"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}

        {hasMoreConvos && (
          <button
            type="button"
            onClick={() =>
              void fetchConversations(searchQuery, conversations.length, true)
            }
            className="w-full rounded-xl border border-slate-200 dark:border-white/[0.08] py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-white/[0.04] cursor-pointer"
          >
            Load older conversations
          </button>
        )}
      </div>

      {/* User Footer */}
      <div className="border-t border-slate-200/80 dark:border-white/[0.06] p-3 space-y-2">
        <div className="flex items-center gap-2.5 px-1.5">
          {user?.photoUrl ? (
            <img
              src={user.photoUrl}
              alt={user.displayName}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-semibold shrink-0">
              {(user?.displayName || 'U').slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
              {user?.displayName}
            </p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {user?.email}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#12151C] px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.06] cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Settings</span>
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#12151C] px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.06] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Log Out</span>
          </button>
        </div>

        {user?.role === 'admin' && (
          <button
            type="button"
            onClick={onOpenAdmin}
            className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-blue-500/30 bg-blue-500/10 px-2.5 py-2 text-xs font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-500/15 cursor-pointer"
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Admin Console</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-[#0B0D11] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      {sidebarOpen && (
        <aside className="hidden md:block w-[272px] shrink-0 h-full">
          {renderSidebarContent(false)}
        </aside>
      )}

      {/* Mobile Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside className="relative z-10 w-[280px] max-w-[82vw] h-full">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Chat Panel */}
      <div className="flex flex-1 flex-col min-w-0 h-full">
        {/* Top Workspace Header */}
        <header className="flex items-center justify-between gap-4 border-b border-slate-200/80 dark:border-white/[0.07] bg-white/80 dark:bg-[#0B0D11]/90 backdrop-blur-md px-4 sm:px-6 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="md:hidden rounded-lg p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/[0.06] cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>

            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="hidden md:inline-flex rounded-lg p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/[0.06] cursor-pointer"
                aria-label="Expand sidebar"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            )}

            <h1 className="truncate font-display text-sm font-semibold text-slate-900 dark:text-white">
              {activeConversation?.title || `${brand.brandName} Assistant`}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline text-xs font-mono text-slate-500 dark:text-slate-400">
              {brand.aiProvider} · {brand.aiModel}
            </span>
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="rounded-xl border border-slate-200 dark:border-white/[0.1] p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
              aria-label="Toggle color theme"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          </div>
        </header>

        {/* Missing Provider API Key Setup Warning (Honest, never fake AI) */}
        {!brand.providerConfigured && (
          <div className="mx-auto w-full max-w-3xl px-4 pt-4">
            <div className="rounded-xl border border-amber-300 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">
                  AI Provider Key Not Configured ({brand.aiProvider})
                </p>
                <p className="mt-0.5">
                  Configure the required server environment key in{' '}
                  <strong>Settings &gt; Secrets</strong> (for example{' '}
                  <code className="font-mono">GEMINI_API_KEY</code> or{' '}
                  <code className="font-mono">OPENAI_API_KEY</code>) to enable real LLM
                  responses.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Messages / Welcome Area */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
          <div className="mx-auto max-w-3xl">
            {loadingMessages ? (
              <div className="space-y-4 pt-6">
                <div className="h-12 w-2/3 ml-auto rounded-2xl bg-slate-200/70 dark:bg-white/[0.05] animate-pulse" />
                <div className="h-28 w-4/5 rounded-2xl bg-slate-200/70 dark:bg-white/[0.05] animate-pulse" />
              </div>
            ) : messages.length === 0 && !streaming ? (
              <div className="py-10 sm:py-16">
                <div className="flex items-center gap-3 mb-4">
                  <BrandMark size={34} />
                  <div>
                    <p className="text-[11px] font-mono tracking-wider text-slate-500 dark:text-slate-400">
                      {brand.developerAttribution}
                    </p>
                  </div>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
                  Hello, {user?.displayName?.split(' ')[0] || 'there'}. How can I help today?
                </h2>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-xl">
                  Ask about programming, science, mathematics, writing, translation, or
                  reasoning. Your conversations are private to your account.
                </p>

                <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {EXAMPLE_PROMPTS.map((item) => (
                    <button
                      key={item.title}
                      type="button"
                      onClick={() =>
                        void streamChat({
                          prompt: item.prompt,
                          conversationId: activeConversationId,
                        })
                      }
                      className="text-left rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#12151C] hover:border-blue-500/40 dark:hover:border-blue-400/40 p-4 transition-colors cursor-pointer"
                    >
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">
                        {item.title}
                      </p>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400 line-clamp-2">
                        {item.prompt}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-7 pb-6">
                {messages.map((msg, idx) => {
                  const isUser = msg.role === 'user';
                  const isLastAssistant =
                    !isUser &&
                    idx === messages.length - 1 &&
                    !streaming;

                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                    >
                      {isUser ? (
                        <div className="max-w-[85%] sm:max-w-[75%] rounded-2xl rounded-tr-sm bg-blue-600 text-white px-4 py-3 text-[15px] leading-relaxed whitespace-pre-wrap shadow-xs">
                          {msg.content}
                        </div>
                      ) : (
                        <div className="flex items-start gap-3.5 w-full max-w-full min-w-0">
                          <BrandMark size={26} className="shrink-0 mt-1" />
                          <div className="min-w-0 flex-1">
                            <MarkdownRenderer content={msg.content} />

                            {/* Message Actions Bar */}
                            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                              <button
                                type="button"
                                onClick={() => void handleCopyResponse(msg.id, msg.content)}
                                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-slate-200/70 dark:hover:bg-white/[0.06] hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                              >
                                {copiedMessageId === msg.id ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                                    <span>Copied</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5" />
                                    <span>Copy</span>
                                  </>
                                )}
                              </button>

                              {isLastAssistant && (
                                <button
                                  type="button"
                                  onClick={() => void handleRegenerate(msg.id)}
                                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-slate-200/70 dark:hover:bg-white/[0.06] hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span>Regenerate</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => void handleFeedback(msg.id, 'helpful')}
                                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 transition-colors cursor-pointer ${
                                  msg.feedbackRating === 'helpful'
                                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                    : 'hover:bg-slate-200/70 dark:hover:bg-white/[0.06] hover:text-slate-900 dark:hover:text-white'
                                }`}
                                aria-label="Mark response helpful"
                              >
                                <ThumbsUp className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => void handleFeedback(msg.id, 'unhelpful')}
                                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 transition-colors cursor-pointer ${
                                  msg.feedbackRating === 'unhelpful'
                                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                                    : 'hover:bg-slate-200/70 dark:hover:bg-white/[0.06] hover:text-slate-900 dark:hover:text-white'
                                }`}
                                aria-label="Mark response unhelpful"
                              >
                                <ThumbsDown className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Live Streaming Assistant Response */}
                {streaming && (
                  <div className="flex items-start gap-3.5 w-full">
                    <BrandMark size={26} className="shrink-0 mt-1" />
                    <div className="min-w-0 flex-1">
                      {streamingAssistantText ? (
                        <MarkdownRenderer content={streamingAssistantText} />
                      ) : (
                        <div className="flex items-center gap-2 py-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="inline-flex gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-bounce [animation-delay:-0.2s]" />
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-bounce [animation-delay:-0.1s]" />
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-bounce" />
                          </span>
                          <span>Generating response...</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>
            )}

            {errorBanner && (
              <div className="mt-4 rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300 flex items-center justify-between gap-3">
                <span>{errorBanner}</span>
                <button
                  type="button"
                  onClick={() => setErrorBanner(null)}
                  className="rounded p-1 hover:bg-red-200/50 dark:hover:bg-red-500/20 cursor-pointer"
                  aria-label="Dismiss error"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Text-Only Composer */}
        <div className="border-t border-slate-200/80 dark:border-white/[0.07] bg-slate-50 dark:bg-[#0B0D11] px-4 sm:px-6 py-4">
          <div className="mx-auto max-w-3xl">
            <div className="rounded-2xl border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#12151C] shadow-sm focus-within:ring-2 focus-within:ring-blue-500/30 transition-shadow p-3">
              <textarea
                ref={textareaRef}
                rows={1}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (
                    e.key === 'Enter' &&
                    !e.shiftKey &&
                    preferences.sendOnEnter
                  ) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                placeholder={`Ask ${brand.brandName} anything...`}
                className="w-full resize-none bg-transparent px-1.5 py-1 text-[15px] leading-relaxed text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none max-h-[200px]"
              />

              <div className="mt-2 flex items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
                  <span
                    className={
                      inputText.length > maxChars
                        ? 'text-red-500 font-semibold'
                        : ''
                    }
                  >
                    {inputText.length.toLocaleString()} / {maxChars.toLocaleString()}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="hidden sm:inline">
                    {preferences.sendOnEnter
                      ? 'Enter to send, Shift+Enter for new line'
                      : 'Click Send to submit'}
                  </span>
                </div>

                {streaming ? (
                  <button
                    type="button"
                    onClick={handleStopGenerating}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-3.5 py-2 text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    <span>Stop</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!inputText.trim() || inputText.length > maxChars}
                    onClick={() => void handleSend()}
                    className="inline-flex items-center justify-center rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white p-2.5 transition-colors cursor-pointer"
                    aria-label="Send message"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onHistoryCleared={() => {
          setConversations([]);
          setActiveConversationId(null);
          setMessages([]);
        }}
      />
    </div>
  );
};
