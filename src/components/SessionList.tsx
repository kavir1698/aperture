'use client';

import { useState } from 'react';
import { MessageSquare, Plus, Trash2, Edit2, Check, X, Sparkles } from 'lucide-react';
import { useChatStore } from '@/stores/chat-store';
import { useModelStore } from '@/stores/model-store';
import { useConfigStore } from '@/stores/config-store';
import ChatSearch from './ChatSearch';

export default function SessionList() {
  const {
    sessions,
    activeChatId,
    setActiveChat,
    createChat,
    deleteChat,
    renameChat,
  } = useChatStore();
  const selectedModelId = useModelStore((s) => s.selectedModelId);
  const models = useModelStore((s) => s.models);
  const activeSystemPromptId = useConfigStore((s) => s.activeSystemPromptId);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleNewChat = () => {
    createChat(selectedModelId, activeSystemPromptId);
  };

  const startRename = (id: string, name: string) => {
    setEditingId(id);
    setEditName(name);
  };

  const commitRename = (id: string) => {
    if (editName.trim()) {
      renameChat(id, editName.trim());
    }
    setEditingId(null);
  };

  const getModelName = (modelId: string) => {
    return models.find((m) => m.id === modelId)?.name || modelId.split('/').pop() || modelId;
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800">
        <h2 className="text-sm font-semibold text-zinc-300">Chats</h2>
        <button
          onClick={handleNewChat}
          className="p-1.5 hover:bg-zinc-700 rounded-lg text-zinc-400 hover:text-zinc-200 transition-colors"
          title="New Chat"
        >
          <Plus size={16} />
        </button>
      </div>
      <ChatSearch />
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {sessions.length === 0 ? (
          <div className="text-center py-8 px-4 space-y-2">
            <MessageSquare size={24} className="text-zinc-700 mx-auto" />
            <p className="text-xs text-zinc-500">
              No chats yet
            </p>
            <button
              onClick={handleNewChat}
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-600/10 hover:bg-blue-600/20 text-blue-400 rounded-lg text-xs transition-colors"
            >
              <Plus size={12} />
              Create your first chat
            </button>
          </div>
        ) : (
          sessions
            .sort((a, b) => b.updatedAt - a.updatedAt)
            .map((session) => (
              <div
                key={session.id}
                className={`group flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                  session.id === activeChatId
                    ? 'bg-zinc-700 text-zinc-100'
                    : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
                }`}
                onClick={() => setActiveChat(session.id)}
              >
                <MessageSquare size={14} className="shrink-0" />
                <div className="flex-1 min-w-0">
                  {editingId === session.id ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitRename(session.id);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        className="flex-1 bg-zinc-600 rounded px-1 py-0.5 text-xs text-zinc-100 outline-none"
                        autoFocus
                        onClick={(e) => e.stopPropagation()}
                      />
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          commitRename(session.id);
                        }}
                        className="p-0.5 hover:bg-zinc-500 rounded"
                      >
                        <Check size={10} />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingId(null);
                        }}
                        className="p-0.5 hover:bg-zinc-500 rounded"
                      >
                        <X size={10} />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="text-sm truncate">{session.name}</div>
                      <div className="flex items-center gap-1 text-xs text-zinc-500">
                        <Sparkles size={10} className="text-blue-400" />
                        <span className="truncate">{getModelName(session.modelId)}</span>
                      </div>
                    </>
                  )}
                </div>
                <div className="hidden group-hover:flex items-center gap-0.5">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      startRename(session.id, session.name);
                    }}
                    className="p-1 hover:bg-zinc-600 rounded text-zinc-500 hover:text-zinc-300 transition-colors"
                    aria-label="Rename chat"
                  >
                    <Edit2 size={11} />
                  </button>
                  {confirmDeleteId === session.id ? (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteChat(session.id);
                        setConfirmDeleteId(null);
                      }}
                      className="p-1 bg-red-600/20 hover:bg-red-600/40 rounded text-red-400 transition-colors"
                      aria-label="Confirm delete"
                    >
                      <Check size={11} />
                    </button>
                  ) : (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmDeleteId(session.id);
                      }}
                      onBlur={() => setTimeout(() => setConfirmDeleteId(null), 200)}
                      className="p-1 hover:bg-zinc-600 rounded text-zinc-500 hover:text-red-400 transition-colors"
                      aria-label="Delete chat"
                    >
                      <Trash2 size={11} />
                    </button>
                  )}
                </div>
              </div>
            ))
        )}
      </div>
    </div>
  );
}
