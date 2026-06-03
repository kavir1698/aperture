'use client';

import { useState } from 'react';
import { User, Bot, Edit2, Save, X, GripHorizontal, Wrench, RotateCcw, Trash2, RefreshCw, Copy, Check, Coins } from 'lucide-react';
import type { ChatMessage } from '@/lib/types';
import { formatTimestamp, formatTokens, formatCost, calculateCost } from '@/lib/utils';
import { useChatStore } from '@/stores/chat-store';
import { useModelStore } from '@/stores/model-store';
import MarkdownRenderer from './MarkdownRenderer';

interface MessageCardProps {
  message: ChatMessage;
  onEdit: (messageId: string, newContent: string) => void;
  onFork: (messageId: string) => void;
  onResend: (messageId: string) => void;
  onDelete: (messageId: string) => void;
  onRegenerate: (messageId: string) => void;
}

export default function MessageCard({
  message,
  onEdit,
  onFork,
  onResend,
  onDelete,
  onRegenerate,
}: MessageCardProps) {
  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState(message.content);
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const isUser = message.role === 'user';
  const isTool = message.role === 'tool';
  const isSystem = message.role === 'system';

  if (isSystem) return null;

  const handleCopyContent = () => {
    navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveEdit = () => {
    if (editContent.trim() !== message.content) {
      onEdit(message.id, editContent.trim());
      onFork(message.id);
    }
    setEditing(false);
  };

  const handleCancelEdit = () => {
    setEditContent(message.content);
    setEditing(false);
  };

  return (
    <div
      className={`group flex gap-4 px-4 py-5 transition-colors ${
        isTool ? 'bg-yellow-900/10 border-l-2 border-yellow-600/50' : 'hover:bg-zinc-900/30'
      }`}
    >
      <div className="shrink-0 mt-1">
        {isUser ? (
          <div className="w-7 h-7 rounded-full bg-blue-600 flex items-center justify-center ring-2 ring-blue-600/20">
            <User size={14} className="text-white" />
          </div>
        ) : isTool ? (
          <div className="w-7 h-7 rounded-full bg-yellow-600 flex items-center justify-center ring-2 ring-yellow-600/20">
            <Wrench size={14} className="text-white" />
          </div>
        ) : (
          <div className="w-7 h-7 rounded-full bg-emerald-600 flex items-center justify-center ring-2 ring-emerald-600/20">
            <Bot size={14} className="text-white" />
          </div>
        )}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1.5">
          <span className="text-xs font-semibold text-zinc-400">
            {isUser ? 'You' : isTool ? 'Tool' : 'Assistant'}
          </span>
          <span className="text-xs text-zinc-600">{formatTimestamp(message.timestamp)}</span>
          {message.edited && (
            <span className="text-[10px] text-yellow-500/80 bg-yellow-500/10 px-1.5 py-0.5 rounded-full">edited</span>
          )}

          <div className="flex items-center gap-0.5 ml-auto opacity-0 group-hover:opacity-100 transition-opacity duration-150">
            {!editing && (
              <button
                onClick={handleCopyContent}
                className="p-1 hover:bg-zinc-700 rounded text-zinc-500 hover:text-zinc-300 transition-colors"
                title={copied ? 'Copied!' : 'Copy message'}
                aria-label="Copy message"
              >
                {copied ? <Check size={12} className="text-green-400" /> : <Copy size={12} />}
              </button>
            )}
            {!editing && isUser && (
              <button
                onClick={() => {
                  setEditContent(message.content);
                  setEditing(true);
                }}
                className="p-1 hover:bg-zinc-700 rounded text-zinc-500 hover:text-zinc-300 transition-colors"
                title="Edit"
                aria-label="Edit message"
              >
                <Edit2 size={12} />
              </button>
            )}
            {!editing && isUser && (
              <button
                onClick={() => onResend(message.id)}
                className="p-1 hover:bg-zinc-700 rounded text-zinc-500 hover:text-zinc-300 transition-colors"
                title="Resend from here"
                aria-label="Resend message"
              >
                <RotateCcw size={12} />
              </button>
            )}
            {!editing && (
              <button
                onClick={() => onRegenerate(message.id)}
                className="p-1 hover:bg-zinc-700 rounded text-zinc-500 hover:text-zinc-300 transition-colors"
                title="Regenerate"
                aria-label="Regenerate response"
              >
                <RefreshCw size={12} />
              </button>
            )}
            {!editing && (confirmDelete ? (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(message.id);
                  setConfirmDelete(false);
                }}
                className="p-1 bg-red-600/20 hover:bg-red-600/40 rounded text-red-400 transition-colors"
                title="Confirm delete"
              >
                <Check size={12} />
              </button>
            ) : (
              <button
                onClick={() => setConfirmDelete(true)}
                onBlur={() => setTimeout(() => setConfirmDelete(false), 200)}
                className="p-1 hover:bg-zinc-700 rounded text-zinc-500 hover:text-red-400 transition-colors"
                title="Delete"
                aria-label="Delete message"
              >
                <Trash2 size={12} />
              </button>
            ))}
          </div>
        </div>

        {editing ? (
          <div className="space-y-2">
            <textarea
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              className="w-full bg-zinc-800 border border-blue-600 rounded-lg px-3 py-2 text-sm text-zinc-200 outline-none resize-none min-h-[80px]"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Escape') handleCancelEdit();
              }}
            />
            <div className="flex items-center gap-2 text-xs text-zinc-500">
              <span>Press Esc to cancel</span>
              <div className="flex gap-1 ml-auto">
                <button
                  onClick={handleCancelEdit}
                  className="px-2 py-1 bg-zinc-700 hover:bg-zinc-600 rounded text-zinc-300 flex items-center gap-1"
                >
                  <X size={12} />
                  Cancel
                </button>
                <button
                  onClick={handleSaveEdit}
                  className="px-2 py-1 bg-blue-600 hover:bg-blue-700 rounded text-white flex items-center gap-1"
                >
                  <Save size={12} />
                  Save & Resend
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            {message.images && message.images.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-2">
                {message.images.map((img, idx) => (
                  <img
                    key={idx}
                    src={img}
                    alt={`Generated ${idx + 1}`}
                    className="max-h-64 rounded-lg border border-zinc-700 cursor-pointer hover:border-zinc-500 transition-colors"
                    onClick={() => {
                      const w = window.open('', '_blank');
                      if (w) {
                        w.document.write(`<img src="${img}" style="max-width:100%;height:auto"/>`);
                      }
                    }}
                  />
                ))}
              </div>
            )}

            {message.files && message.files.length > 0 && (
              <div className="mb-2 space-y-1">
                {message.files.map((f, idx) => (
                  <div
                    key={idx}
                    className="text-xs text-zinc-500 font-mono bg-zinc-800 px-2 py-1 rounded border border-zinc-700"
                  >
                    📎 {f.name}
                  </div>
                ))}
              </div>
            )}

            <div className="text-sm text-zinc-200 leading-relaxed">
              {isUser ? (
                <div className="whitespace-pre-wrap">{message.content}</div>
              ) : (
                <MarkdownRenderer content={message.content} />
              )}
            </div>

            {message.toolCalls && message.toolCalls.length > 0 && (
              <div className="mt-3 p-3 bg-zinc-800/40 rounded-xl border border-zinc-700/50">
                <div className="flex items-center gap-1.5 text-xs text-zinc-500 mb-2 font-medium">
                  <GripHorizontal size={12} />
                  Tool Calls
                </div>
                <div className="space-y-1.5">
                  {message.toolCalls.map((tc) => (
                    <div key={tc.id} className="text-xs font-mono">
                      <span className="text-blue-400 font-medium">{tc.function.name}</span>
                      <span className="text-zinc-600">(</span>
                      <span className="text-zinc-400">
                        {tc.function.arguments.length > 300
                          ? tc.function.arguments.substring(0, 300) + '...'
                          : tc.function.arguments}
                      </span>
                      <span className="text-zinc-600">)</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {message.tokensUsed && !isUser && (
              <TokensDisplay tokens={message.tokensUsed} />
            )}
          </>
        )}
      </div>
    </div>
  );
}

function TokensDisplay({ tokens }: { tokens: NonNullable<ChatMessage['tokensUsed']> }) {
  const activeChatId = useChatStore((s) => s.activeChatId);
  const session = useChatStore((s) => s.sessions.find((sess) => sess.id === activeChatId));
  const modelPricing = useModelStore((s) =>
    session ? s.models.find((m) => m.id === session.modelId)?.pricing : undefined
  );
  const cost = calculateCost(tokens, modelPricing);

  return (
    <div className="mt-2 flex items-center gap-1.5 text-[10px] text-zinc-500 font-mono bg-zinc-800/30 px-2 py-1 rounded-full w-fit">
      <Coins size={10} className="text-zinc-500" />
      <span className="text-zinc-400">{formatTokens(tokens)}</span>
      {cost !== null && (
        <span className="text-zinc-500">· {formatCost(cost)}</span>
      )}
    </div>
  );
}
