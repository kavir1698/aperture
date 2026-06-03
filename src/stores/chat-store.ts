import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ChatSession, ChatMessage, TokenUsage } from '@/lib/types';
import { v4 as uuidv4 } from 'uuid';

interface ChatState {
  sessions: ChatSession[];
  activeChatId: string | null;
  isLoading: boolean;
  streamingContent: string;
  setLoading: (loading: boolean) => void;
  setStreamingContent: (content: string) => void;
  appendStreamingContent: (chunk: string) => void;
  createChat: (modelId: string, systemPromptId?: string | null) => string;
  deleteChat: (id: string) => void;
  renameChat: (id: string, name: string) => void;
  setChatModel: (chatId: string, modelId: string) => void;
  setChatSystemPrompt: (chatId: string, systemPromptId: string | null) => void;
  setActiveChat: (id: string | null) => void;
  addMessage: (chatId: string, message: ChatMessage) => void;
  updateMessage: (chatId: string, messageId: string, content: string, toolCalls?: ChatMessage['toolCalls']) => void;
  updateMessageImages: (chatId: string, messageId: string, images: string[]) => void;
  updateMessageTokens: (chatId: string, messageId: string, tokens: TokenUsage) => void;
  deleteMessage: (chatId: string, messageId: string) => void;
  truncateAfter: (chatId: string, messageId: string) => void;
  getActiveSession: () => ChatSession | undefined;
  getActiveMessages: () => ChatMessage[];
}

export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => ({
      sessions: [],
      activeChatId: null,
      isLoading: false,
      streamingContent: '',
      setLoading: (isLoading) => set({ isLoading }),
      setStreamingContent: (streamingContent) => set({ streamingContent }),
      appendStreamingContent: (chunk) =>
        set((state) => ({ streamingContent: state.streamingContent + chunk })),
      createChat: (modelId, systemPromptId) => {
        const id = uuidv4();
        const session: ChatSession = {
          id,
          name: 'New Chat',
          messages: [],
          modelId,
          systemPromptId: systemPromptId ?? undefined,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        set((state) => ({
          sessions: [session, ...state.sessions],
          activeChatId: id,
        }));
        return id;
      },
      deleteChat: (id) =>
        set((state) => ({
          sessions: state.sessions.filter((s) => s.id !== id),
          activeChatId: state.activeChatId === id ? null : state.activeChatId,
        })),
      renameChat: (id, name) =>
        set((state) => ({
          sessions: state.sessions.map((s) =>
            s.id === id ? { ...s, name, updatedAt: Date.now() } : s
          ),
        })),
      setChatModel: (chatId, modelId) =>
        set((state) => ({
          sessions: state.sessions.map((s) =>
            s.id === chatId ? { ...s, modelId, updatedAt: Date.now() } : s
          ),
        })),
      setChatSystemPrompt: (chatId, systemPromptId) =>
        set((state) => ({
          sessions: state.sessions.map((s) =>
            s.id === chatId ? { ...s, systemPromptId: systemPromptId ?? undefined, updatedAt: Date.now() } : s
          ),
        })),
      setActiveChat: (id) => set({ activeChatId: id, streamingContent: '' }),
      addMessage: (chatId, message) =>
        set((state) => ({
          sessions: state.sessions.map((s) =>
            s.id === chatId
              ? { ...s, messages: [...s.messages, message], updatedAt: Date.now() }
              : s
          ),
        })),
      updateMessage: (chatId, messageId, content, toolCalls) =>
        set((state) => ({
          sessions: state.sessions.map((s) =>
            s.id === chatId
              ? {
                  ...s,
                  messages: s.messages.map((m) =>
                    m.id === messageId
                      ? { ...m, content, toolCalls: toolCalls !== undefined ? toolCalls : m.toolCalls, edited: m.content !== '' && m.content !== content }
                      : m
                  ),
                  updatedAt: Date.now(),
                }
              : s
          ),
        })),
      updateMessageImages: (chatId, messageId, images) =>
        set((state) => ({
          sessions: state.sessions.map((s) =>
            s.id === chatId
              ? {
                  ...s,
                  messages: s.messages.map((m) =>
                    m.id === messageId ? { ...m, images } : m
                  ),
                  updatedAt: Date.now(),
                }
              : s
          ),
        })),
      updateMessageTokens: (chatId, messageId, tokens) =>
        set((state) => ({
          sessions: state.sessions.map((s) =>
            s.id === chatId
              ? {
                  ...s,
                  messages: s.messages.map((m) =>
                    m.id === messageId ? { ...m, tokensUsed: tokens } : m
                  ),
                  updatedAt: Date.now(),
                }
              : s
          ),
        })),
      deleteMessage: (chatId, messageId) =>
        set((state) => ({
          sessions: state.sessions.map((s) =>
            s.id === chatId
              ? { ...s, messages: s.messages.filter((m) => m.id !== messageId), updatedAt: Date.now() }
              : s
          ),
        })),
      truncateAfter: (chatId, messageId) =>
        set((state) => ({
          sessions: state.sessions.map((s) => {
            if (s.id !== chatId) return s;
            const idx = s.messages.findIndex((m) => m.id === messageId);
            if (idx === -1) return s;
            return {
              ...s,
              messages: s.messages.slice(0, idx + 1),
              updatedAt: Date.now(),
            };
          }),
        })),
      getActiveSession: () => {
        const state = get();
        return state.sessions.find((s) => s.id === state.activeChatId);
      },
      getActiveMessages: () => {
        const state = get();
        const session = state.sessions.find((s) => s.id === state.activeChatId);
        return session?.messages ?? [];
      },
    }),
    {
      name: 'aperture-chats',
      partialize: (state) => ({
        sessions: state.sessions,
        activeChatId: state.activeChatId,
      }),
    }
  )
);
