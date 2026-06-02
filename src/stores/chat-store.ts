import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ChatSession, ChatMessage } from '@/lib/types';
import { v4 as uuidv4 } from 'uuid';

interface ChatState {
  sessions: ChatSession[];
  activeChatId: string | null;
  isLoading: boolean;
  streamingContent: string;
  setLoading: (loading: boolean) => void;
  setStreamingContent: (content: string) => void;
  appendStreamingContent: (chunk: string) => void;
  createChat: (modelId: string) => string;
  deleteChat: (id: string) => void;
  renameChat: (id: string, name: string) => void;
  setActiveChat: (id: string | null) => void;
  addMessage: (chatId: string, message: ChatMessage) => void;
  updateMessage: (chatId: string, messageId: string, content: string) => void;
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
      createChat: (modelId) => {
        const id = uuidv4();
        const session: ChatSession = {
          id,
          name: 'New Chat',
          messages: [],
          modelId,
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
      setActiveChat: (id) => set({ activeChatId: id, streamingContent: '' }),
      addMessage: (chatId, message) =>
        set((state) => ({
          sessions: state.sessions.map((s) =>
            s.id === chatId
              ? { ...s, messages: [...s.messages, message], updatedAt: Date.now() }
              : s
          ),
        })),
      updateMessage: (chatId, messageId, content) =>
        set((state) => ({
          sessions: state.sessions.map((s) =>
            s.id === chatId
              ? {
                  ...s,
                  messages: s.messages.map((m) =>
                    m.id === messageId ? { ...m, content, edited: true } : m
                  ),
                  updatedAt: Date.now(),
                }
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
      name: 'chatui-chats',
      partialize: (state) => ({
        sessions: state.sessions,
        activeChatId: state.activeChatId,
      }),
    }
  )
);
