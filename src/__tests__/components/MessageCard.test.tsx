import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import MessageCard from '@/components/MessageCard';
import { useChatStore } from '@/stores/chat-store';
import { useModelStore } from '@/stores/model-store';
import type { ChatMessage } from '@/lib/types';

function createMessage(overrides: Partial<ChatMessage> = {}): ChatMessage {
  return {
    id: 'msg-1',
    role: 'user',
    content: 'Hello there',
    timestamp: 1700000000000,
    ...overrides,
  };
}

vi.mock('@/components/MarkdownRenderer', () => ({
  default: ({ content }: { content: string }) => <div data-testid="markdown">{content}</div>,
}));

describe('MessageCard', () => {
  const onEdit = vi.fn();
  const onFork = vi.fn();
  const onResend = vi.fn();
  const onDelete = vi.fn();
  const onRegenerate = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('user message', () => {
    it('renders user message content', () => {
      render(
        <MessageCard
          message={createMessage()}
          onEdit={onEdit}
          onFork={onFork}
          onResend={onResend}
          onDelete={onDelete}
          onRegenerate={onRegenerate}
        />
      );
      expect(screen.getByText('Hello there')).toBeInTheDocument();
      expect(screen.getByText('You')).toBeInTheDocument();
    });

    it('shows edit button on hover', () => {
      render(
        <MessageCard
          message={createMessage()}
          onEdit={onEdit}
          onFork={onFork}
          onResend={onResend}
          onDelete={onDelete}
          onRegenerate={onRegenerate}
        />
      );
      expect(screen.getByTitle('Edit')).toBeInTheDocument();
    });

    it('shows resend button', () => {
      render(
        <MessageCard
          message={createMessage()}
          onEdit={onEdit}
          onFork={onFork}
          onResend={onResend}
          onDelete={onDelete}
          onRegenerate={onRegenerate}
        />
      );
      expect(screen.getByTitle('Resend from here')).toBeInTheDocument();
    });

    it('enters edit mode on edit button click', () => {
      render(
        <MessageCard
          message={createMessage()}
          onEdit={onEdit}
          onFork={onFork}
          onResend={onResend}
          onDelete={onDelete}
          onRegenerate={onRegenerate}
        />
      );
      fireEvent.click(screen.getByTitle('Edit'));
      expect(screen.getByText('Save & Resend')).toBeInTheDocument();
      expect(screen.getByText('Cancel')).toBeInTheDocument();
    });

    it('cancels editing on Cancel click', () => {
      render(
        <MessageCard
          message={createMessage()}
          onEdit={onEdit}
          onFork={onFork}
          onResend={onResend}
          onDelete={onDelete}
          onRegenerate={onRegenerate}
        />
      );
      fireEvent.click(screen.getByTitle('Edit'));
      fireEvent.click(screen.getByText('Cancel'));
      expect(onEdit).not.toHaveBeenCalled();
    });

    it('saves edit and calls onEdit + onFork', () => {
      render(
        <MessageCard
          message={createMessage()}
          onEdit={onEdit}
          onFork={onFork}
          onResend={onResend}
          onDelete={onDelete}
          onRegenerate={onRegenerate}
        />
      );
      fireEvent.click(screen.getByTitle('Edit'));

      const textarea = screen.getByRole('textbox');
      fireEvent.change(textarea, { target: { value: 'Edited message' } });
      fireEvent.click(screen.getByText('Save & Resend'));

      expect(onEdit).toHaveBeenCalledWith('msg-1', 'Edited message');
      expect(onFork).toHaveBeenCalledWith('msg-1');
    });

    it('calls onResend on resend button click', () => {
      render(
        <MessageCard
          message={createMessage()}
          onEdit={onEdit}
          onFork={onFork}
          onResend={onResend}
          onDelete={onDelete}
          onRegenerate={onRegenerate}
        />
      );
      fireEvent.click(screen.getByTitle('Resend from here'));
      expect(onResend).toHaveBeenCalledWith('msg-1');
    });
  });

  describe('assistant message', () => {
    it('renders assistant label', () => {
      render(
        <MessageCard
          message={createMessage({ role: 'assistant', content: 'I can help' })}
          onEdit={onEdit}
          onFork={onFork}
          onResend={onResend}
          onDelete={onDelete}
          onRegenerate={onRegenerate}
        />
      );
      expect(screen.getByText('Assistant')).toBeInTheDocument();
    });

    it('renders markdown for assistant messages', () => {
      render(
        <MessageCard
          message={createMessage({ role: 'assistant', content: '**bold**' })}
          onEdit={onEdit}
          onFork={onFork}
          onResend={onResend}
          onDelete={onDelete}
          onRegenerate={onRegenerate}
        />
      );
      expect(screen.getByTestId('markdown')).toBeInTheDocument();
    });

    it('shows regenerate button', () => {
      render(
        <MessageCard
          message={createMessage({ role: 'assistant' })}
          onEdit={onEdit}
          onFork={onFork}
          onResend={onResend}
          onDelete={onDelete}
          onRegenerate={onRegenerate}
        />
      );
      fireEvent.click(screen.getByTitle('Regenerate'));
      expect(onRegenerate).toHaveBeenCalledWith('msg-1');
    });
  });

  describe('tool message', () => {
    it('renders tool label', () => {
      render(
        <MessageCard
          message={createMessage({ role: 'tool', content: 'Result' })}
          onEdit={onEdit}
          onFork={onFork}
          onResend={onResend}
          onDelete={onDelete}
          onRegenerate={onRegenerate}
        />
      );
      expect(screen.getByText('Tool')).toBeInTheDocument();
    });
  });

  describe('system message', () => {
    it('does not render system messages', () => {
      const { container } = render(
        <MessageCard
          message={createMessage({ role: 'system', content: 'System prompt' })}
          onEdit={onEdit}
          onFork={onFork}
          onResend={onResend}
          onDelete={onDelete}
          onRegenerate={onRegenerate}
        />
      );
      expect(container.firstChild).toBeNull();
    });
  });

  describe('edited badge', () => {
    it('shows edited badge when message is edited', () => {
      render(
        <MessageCard
          message={createMessage({ edited: true })}
          onEdit={onEdit}
          onFork={onFork}
          onResend={onResend}
          onDelete={onDelete}
          onRegenerate={onRegenerate}
        />
      );
      expect(screen.getByText('edited')).toBeInTheDocument();
    });
  });

  describe('tool calls', () => {
    it('renders tool calls when present', () => {
      const toolCalls = [
        { id: 'tc-1', function: { name: 'search', arguments: '{"query":"test"}' } },
      ];
      render(
        <MessageCard
          message={createMessage({ role: 'assistant', toolCalls })}
          onEdit={onEdit}
          onFork={onFork}
          onResend={onResend}
          onDelete={onDelete}
          onRegenerate={onRegenerate}
        />
      );
      expect(screen.getByText('Tool Calls')).toBeInTheDocument();
      expect(screen.getByText('search')).toBeInTheDocument();
    });
  });

  describe('token display', () => {
    it('renders token usage when present', () => {
      render(
        <MessageCard
          message={createMessage({
            role: 'assistant',
            content: 'Response',
            tokensUsed: { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150 },
          })}
          onEdit={onEdit}
          onFork={onFork}
          onResend={onResend}
          onDelete={onDelete}
          onRegenerate={onRegenerate}
        />
      );
      expect(screen.getByText(/100/)).toBeInTheDocument();
      expect(screen.getByText(/50/)).toBeInTheDocument();
    });

    it('does not show tokens for user messages', () => {
      render(
        <MessageCard
          message={createMessage({
            role: 'user',
            tokensUsed: { prompt_tokens: 100, completion_tokens: 0, total_tokens: 100 },
          })}
          onEdit={onEdit}
          onFork={onFork}
          onResend={onResend}
          onDelete={onDelete}
          onRegenerate={onRegenerate}
        />
      );
      expect(screen.queryByText(/tok/)).not.toBeInTheDocument();
    });
  });

  describe('images', () => {
    it('renders uploaded images', () => {
      render(
        <MessageCard
          message={createMessage({ images: ['data:image/png;base64,abc'] })}
          onEdit={onEdit}
          onFork={onFork}
          onResend={onResend}
          onDelete={onDelete}
          onRegenerate={onRegenerate}
        />
      );
      const img = screen.getByAltText('Generated 1');
      expect(img).toBeInTheDocument();
      expect(img).toHaveAttribute('src', 'data:image/png;base64,abc');
    });
  });

  describe('files', () => {
    it('renders attached files', () => {
      render(
        <MessageCard
          message={createMessage({ files: [{ name: 'script.ts', content: 'code' }] })}
          onEdit={onEdit}
          onFork={onFork}
          onResend={onResend}
          onDelete={onDelete}
          onRegenerate={onRegenerate}
        />
      );
      expect(screen.getByText(/script\.ts/)).toBeInTheDocument();
    });
  });

  describe('delete button', () => {
    it('calls onDelete after confirmation', () => {
      render(
        <MessageCard
          message={createMessage()}
          onEdit={onEdit}
          onFork={onFork}
          onResend={onResend}
          onDelete={onDelete}
          onRegenerate={onRegenerate}
        />
      );
      fireEvent.click(screen.getByTitle('Delete'));
      fireEvent.click(screen.getByTitle('Confirm delete'));
      expect(onDelete).toHaveBeenCalledWith('msg-1');
    });
  });
});
