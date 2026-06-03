import { describe, it, expect, beforeEach } from 'vitest';
import { useChatStore } from '@/stores/chat-store';
import type { ChatMessage, TokenUsage } from '@/lib/types';

function createMessage(overrides: Partial<ChatMessage> = {}): ChatMessage {
  return {
    id: 'msg-1',
    role: 'user',
    content: 'Hello',
    timestamp: Date.now(),
    ...overrides,
  };
}

describe('chat-store', () => {
  beforeEach(() => {
    useChatStore.setState({
      sessions: [],
      activeChatId: null,
      isLoading: false,
      streamingContent: '',
    });
  });

  describe('createChat', () => {
    it('creates a new chat session', () => {
      const id = useChatStore.getState().createChat('test/model');
      const state = useChatStore.getState();
      expect(state.activeChatId).toBe(id);
      expect(state.sessions).toHaveLength(1);
      expect(state.sessions[0].name).toBe('New Chat');
      expect(state.sessions[0].modelId).toBe('test/model');
    });

    it('prepends new chat to sessions list', () => {
      useChatStore.getState().createChat('model-a');
      useChatStore.getState().createChat('model-b');
      const state = useChatStore.getState();
      expect(state.sessions).toHaveLength(2);
      expect(state.sessions[0].modelId).toBe('model-b');
    });

    it('sets systemPromptId when provided', () => {
      const id = useChatStore.getState().createChat('test/model', 'sp-1');
      const session = useChatStore.getState().sessions.find((s) => s.id === id);
      expect(session?.systemPromptId).toBe('sp-1');
    });
  });

  describe('deleteChat', () => {
    it('removes the chat session', () => {
      const id = useChatStore.getState().createChat('test/model');
      useChatStore.getState().deleteChat(id);
      expect(useChatStore.getState().sessions).toHaveLength(0);
    });

    it('clears activeChatId when deleting active chat', () => {
      const id = useChatStore.getState().createChat('test/model');
      useChatStore.getState().deleteChat(id);
      expect(useChatStore.getState().activeChatId).toBeNull();
    });
  });

  describe('renameChat', () => {
    it('updates the chat name', () => {
      const id = useChatStore.getState().createChat('test/model');
      useChatStore.getState().renameChat(id, 'My Renamed Chat');
      const session = useChatStore.getState().sessions.find((s) => s.id === id);
      expect(session?.name).toBe('My Renamed Chat');
    });
  });

  describe('setChatModel', () => {
    it('updates the model for a chat', () => {
      const id = useChatStore.getState().createChat('model-a');
      useChatStore.getState().setChatModel(id, 'model-b');
      const session = useChatStore.getState().sessions.find((s) => s.id === id);
      expect(session?.modelId).toBe('model-b');
    });
  });

  describe('setChatSystemPrompt', () => {
    it('sets the system prompt for a chat', () => {
      const id = useChatStore.getState().createChat('test/model');
      useChatStore.getState().setChatSystemPrompt(id, 'sp-42');
      const session = useChatStore.getState().sessions.find((s) => s.id === id);
      expect(session?.systemPromptId).toBe('sp-42');
    });

    it('clears the system prompt when null', () => {
      const id = useChatStore.getState().createChat('test/model', 'sp-1');
      useChatStore.getState().setChatSystemPrompt(id, null);
      const session = useChatStore.getState().sessions.find((s) => s.id === id);
      expect(session?.systemPromptId).toBeUndefined();
    });
  });

  describe('setActiveChat', () => {
    it('sets the active chat', () => {
      const id = useChatStore.getState().createChat('test/model');
      useChatStore.getState().setActiveChat(null);
      expect(useChatStore.getState().activeChatId).toBeNull();
      useChatStore.getState().setActiveChat(id);
      expect(useChatStore.getState().activeChatId).toBe(id);
    });

    it('clears streaming content on chat switch', () => {
      const id = useChatStore.getState().createChat('test/model');
      useChatStore.setState({ streamingContent: 'partial...' });
      useChatStore.getState().setActiveChat(id);
      expect(useChatStore.getState().streamingContent).toBe('');
    });
  });

  describe('addMessage', () => {
    it('adds a message to a chat', () => {
      const id = useChatStore.getState().createChat('test/model');
      const msg = createMessage();
      useChatStore.getState().addMessage(id, msg);
      const session = useChatStore.getState().sessions.find((s) => s.id === id);
      expect(session?.messages).toHaveLength(1);
      expect(session?.messages[0].content).toBe('Hello');
    });
  });

  describe('updateMessage', () => {
    it('updates message content', () => {
      const id = useChatStore.getState().createChat('test/model');
      const msg = createMessage();
      useChatStore.getState().addMessage(id, msg);
      useChatStore.getState().updateMessage(id, msg.id, 'Updated content');
      const session = useChatStore.getState().sessions.find((s) => s.id === id);
      expect(session?.messages[0].content).toBe('Updated content');
    });

    it('marks message as edited when content changes', () => {
      const id = useChatStore.getState().createChat('test/model');
      const msg = createMessage();
      useChatStore.getState().addMessage(id, msg);
      useChatStore.getState().updateMessage(id, msg.id, 'Changed');
      const session = useChatStore.getState().sessions.find((s) => s.id === id);
      expect(session?.messages[0].edited).toBe(true);
    });

    it('updates toolCalls when provided', () => {
      const id = useChatStore.getState().createChat('test/model');
      const msg = createMessage();
      useChatStore.getState().addMessage(id, msg);
      const toolCalls = [{ id: 'tc-1', function: { name: 'search', arguments: '{}' } }];
      useChatStore.getState().updateMessage(id, msg.id, 'content', toolCalls);
      const session = useChatStore.getState().sessions.find((s) => s.id === id);
      expect(session?.messages[0].toolCalls).toEqual(toolCalls);
    });
  });

  describe('updateMessageImages', () => {
    it('sets images on a message', () => {
      const id = useChatStore.getState().createChat('test/model');
      const msg = createMessage();
      useChatStore.getState().addMessage(id, msg);
      useChatStore.getState().updateMessageImages(id, msg.id, ['data:image/png;base64,abc']);
      const session = useChatStore.getState().sessions.find((s) => s.id === id);
      expect(session?.messages[0].images).toEqual(['data:image/png;base64,abc']);
    });
  });

  describe('updateMessageTokens', () => {
    it('sets token usage on a message', () => {
      const id = useChatStore.getState().createChat('test/model');
      const msg = createMessage();
      useChatStore.getState().addMessage(id, msg);
      const usage: TokenUsage = { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150 };
      useChatStore.getState().updateMessageTokens(id, msg.id, usage);
      const session = useChatStore.getState().sessions.find((s) => s.id === id);
      expect(session?.messages[0].tokensUsed).toEqual(usage);
    });
  });

  describe('deleteMessage', () => {
    it('removes a message from a chat', () => {
      const id = useChatStore.getState().createChat('test/model');
      useChatStore.getState().addMessage(id, createMessage({ id: 'a' }));
      useChatStore.getState().addMessage(id, createMessage({ id: 'b' }));
      useChatStore.getState().deleteMessage(id, 'a');
      const session = useChatStore.getState().sessions.find((s) => s.id === id);
      expect(session?.messages).toHaveLength(1);
      expect(session?.messages[0].id).toBe('b');
    });
  });

  describe('truncateAfter', () => {
    it('keeps only messages up to and including the target', () => {
      const id = useChatStore.getState().createChat('test/model');
      useChatStore.getState().addMessage(id, createMessage({ id: 'a', content: 'first' }));
      useChatStore.getState().addMessage(id, createMessage({ id: 'b', content: 'second' }));
      useChatStore.getState().addMessage(id, createMessage({ id: 'c', content: 'third' }));
      useChatStore.getState().truncateAfter(id, 'b');
      const session = useChatStore.getState().sessions.find((s) => s.id === id);
      expect(session?.messages).toHaveLength(2);
      expect(session?.messages[0].id).toBe('a');
      expect(session?.messages[1].id).toBe('b');
    });

    it('does nothing if messageId not found', () => {
      const id = useChatStore.getState().createChat('test/model');
      useChatStore.getState().addMessage(id, createMessage({ id: 'a' }));
      useChatStore.getState().truncateAfter(id, 'nonexistent');
      const session = useChatStore.getState().sessions.find((s) => s.id === id);
      expect(session?.messages).toHaveLength(1);
    });
  });

  describe('setLoading / setStreamingContent / appendStreamingContent', () => {
    it('toggles loading state', () => {
      useChatStore.getState().setLoading(true);
      expect(useChatStore.getState().isLoading).toBe(true);
      useChatStore.getState().setLoading(false);
      expect(useChatStore.getState().isLoading).toBe(false);
    });

    it('sets streaming content', () => {
      useChatStore.getState().setStreamingContent('Hello');
      expect(useChatStore.getState().streamingContent).toBe('Hello');
    });

    it('appends streaming content', () => {
      useChatStore.getState().setStreamingContent('Hello');
      useChatStore.getState().appendStreamingContent(' world');
      expect(useChatStore.getState().streamingContent).toBe('Hello world');
    });
  });

  describe('getActiveSession / getActiveMessages', () => {
    it('returns the active session', () => {
      const id = useChatStore.getState().createChat('test/model');
      const session = useChatStore.getState().getActiveSession();
      expect(session?.id).toBe(id);
    });

    it('returns undefined when no active chat', () => {
      expect(useChatStore.getState().getActiveSession()).toBeUndefined();
    });

    it('returns active messages', () => {
      const id = useChatStore.getState().createChat('test/model');
      useChatStore.getState().addMessage(id, createMessage({ id: 'a' }));
      const msgs = useChatStore.getState().getActiveMessages();
      expect(msgs).toHaveLength(1);
    });

    it('returns empty array when no active chat', () => {
      expect(useChatStore.getState().getActiveMessages()).toEqual([]);
    });
  });
});
