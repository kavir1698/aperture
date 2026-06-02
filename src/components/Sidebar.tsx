'use client';

import { useState } from 'react';
import { Settings, MessageSquare, PanelLeftClose, PanelLeft } from 'lucide-react';
import SessionList from './SessionList';
import ModelSelector from './ModelSelector';
import ApiKeyConfig, { SystemPromptConfig } from './ApiKeyConfig';
import McpConfig from './McpConfig';

type Tab = 'chats' | 'settings';

export default function Sidebar() {
  const [tab, setTab] = useState<Tab>('chats');
  const [collapsed, setCollapsed] = useState(false);

  if (collapsed) {
    return (
      <div className="w-12 flex flex-col items-center py-3 gap-3 bg-zinc-900 border-r border-zinc-800 shrink-0">
        <button
          onClick={() => setCollapsed(false)}
          className="p-1.5 hover:bg-zinc-700 rounded-lg text-zinc-400 hover:text-zinc-200 transition-colors"
        >
          <PanelLeft size={18} />
        </button>
        <button
          onClick={() => setTab('chats')}
          className={`p-1.5 rounded-lg transition-colors ${
            tab === 'chats' ? 'bg-zinc-700 text-zinc-200' : 'text-zinc-500 hover:text-zinc-300'
          }`}
        >
          <MessageSquare size={18} />
        </button>
        <button
          onClick={() => setTab('settings')}
          className={`p-1.5 rounded-lg transition-colors ${
            tab === 'settings' ? 'bg-zinc-700 text-zinc-200' : 'text-zinc-500 hover:text-zinc-300'
          }`}
        >
          <Settings size={18} />
        </button>
      </div>
    );
  }

  return (
    <div className="w-80 flex flex-col bg-zinc-900 border-r border-zinc-800 shrink-0">
      <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800">
        <div className="flex items-center gap-2">
          <img
            src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%233b82f6' stroke-width='2'%3E%3Cpath d='M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z'/%3E%3C/svg%3E"
            alt="ChatUI logo"
            className="w-5 h-5"
          />
          <span className="text-sm font-bold text-zinc-200">ChatUI</span>
        </div>
        <button
          onClick={() => setCollapsed(true)}
          className="p-1 hover:bg-zinc-700 rounded text-zinc-500 hover:text-zinc-300 transition-colors"
        >
          <PanelLeftClose size={16} />
        </button>
      </div>

      <div className="flex border-b border-zinc-800">
        <button
          onClick={() => setTab('chats')}
          className={`flex-1 py-2 text-xs font-medium transition-colors ${
            tab === 'chats'
              ? 'text-blue-400 border-b-2 border-blue-400'
              : 'text-zinc-500 hover:text-zinc-300'
          }`}
        >
          <MessageSquare size={14} className="inline mr-1" />
          Chats
        </button>
        <button
          onClick={() => setTab('settings')}
          className={`flex-1 py-2 text-xs font-medium transition-colors ${
            tab === 'settings'
              ? 'text-blue-400 border-b-2 border-blue-400'
              : 'text-zinc-500 hover:text-zinc-300'
          }`}
        >
          <Settings size={14} className="inline mr-1" />
          Settings
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {tab === 'chats' ? (
          <SessionList />
        ) : (
          <div className="p-4 space-y-6">
            <ModelSelector />
            <ApiKeyConfig />
            <SystemPromptConfig />
            <McpConfig />
          </div>
        )}
      </div>
    </div>
  );
}
