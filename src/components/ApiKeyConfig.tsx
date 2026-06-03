'use client';

import { useState } from 'react';
import { Key, Eye, EyeOff, Save, Plus, Trash2, Check } from 'lucide-react';
import { useConfigStore } from '@/stores/config-store';
import { v4 as uuidv4 } from 'uuid';
import type { ProviderType } from '@/lib/types';
import { PROVIDER_META } from '@/lib/types';

function ProviderKeyInput({ providerId }: { providerId: ProviderType }) {
  const meta = PROVIDER_META[providerId];
  const apiKeys = useConfigStore((s) => s.apiKeys);
  const setProviderApiKey = useConfigStore((s) => s.setProviderApiKey);
  const [showKey, setShowKey] = useState(false);
  const [inputKey, setInputKey] = useState(apiKeys[providerId] || '');
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    setProviderApiKey(providerId, inputKey);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  return (
    <div className="flex gap-2">
      <div className="relative flex-1">
        <input
          type={showKey ? 'text' : 'password'}
          value={inputKey}
          onChange={(e) => setInputKey(e.target.value)}
          placeholder={meta.placeholder}
          className="w-full bg-zinc-800/50 border border-zinc-700 rounded-lg px-3 py-2 pr-10 text-sm text-zinc-200 outline-none focus:border-blue-500 transition-colors"
        />
        <button
          onClick={() => setShowKey(!showKey)}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
          aria-label={showKey ? 'Hide key' : 'Show key'}
        >
          {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
        </button>
      </div>
      <button
        onClick={handleSave}
        className="px-3 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-white text-sm transition-colors flex items-center gap-1 shrink-0"
      >
        {saved ? <Check size={14} /> : <Save size={14} />}
        {saved ? 'Saved' : 'Save'}
      </button>
    </div>
  );
}

export default function ApiKeyConfig() {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm font-medium text-zinc-400 uppercase tracking-wider">
        <Key size={14} />
        API Keys
      </div>
      {(['openrouter', 'openai', 'anthropic'] as const).map((providerId) => {
        const meta = PROVIDER_META[providerId];
        return (
          <div key={providerId} className="space-y-1.5">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-medium text-zinc-400">
                {meta.icon} {meta.name}
              </span>
              {providerId === 'openrouter' && (
                <span className="text-[10px] text-zinc-600 bg-zinc-800/50 px-1.5 py-0.5 rounded-full">default</span>
              )}
            </div>
            <ProviderKeyInput providerId={providerId} />
          </div>
        );
      })}
    </div>
  );
}

export function SystemPromptConfig() {
  const {
    systemPrompts,
    activeSystemPromptId,
    addSystemPrompt,
    updateSystemPrompt,
    removeSystemPrompt,
    setActiveSystemPrompt,
  } = useConfigStore();
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newContent, setNewContent] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  const handleAdd = () => {
    if (!newName.trim()) return;
    const id = uuidv4();
    addSystemPrompt({ id, name: newName.trim(), content: newContent });
    setNewName('');
    setNewContent('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-medium text-zinc-400 uppercase tracking-wider">
          System Prompts
        </div>
        <button
          onClick={() => setShowAdd(!showAdd)}
          className="p-1 hover:bg-zinc-700 rounded text-zinc-400 hover:text-zinc-200 transition-colors"
        >
          <Plus size={16} />
        </button>
      </div>

      {showAdd && (
        <div className="space-y-2 p-3 bg-zinc-900 rounded-lg border border-zinc-700">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Prompt name..."
            className="w-full bg-zinc-800 border border-zinc-700 rounded px-2 py-1.5 text-sm text-zinc-200 outline-none focus:border-blue-500"
          />
          <textarea
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            placeholder="System prompt content..."
            rows={6}
            className="w-full bg-zinc-800 border border-zinc-700 rounded px-2 py-1.5 text-sm text-zinc-200 outline-none focus:border-blue-500 resize-y min-h-[80px]"
          />
          <div className="flex gap-2">
            <button
              onClick={handleAdd}
              className="px-3 py-1 bg-blue-600 hover:bg-blue-700 rounded text-xs text-white"
            >
              Save
            </button>
            <button
              onClick={() => setShowAdd(false)}
              className="px-3 py-1 bg-zinc-700 hover:bg-zinc-600 rounded text-xs text-zinc-300"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {systemPrompts.map((prompt) => (
        <div key={prompt.id} className="space-y-1">
          <div className="flex items-center gap-1">
            <button
              onClick={() =>
                setActiveSystemPrompt(
                  activeSystemPromptId === prompt.id ? null : prompt.id
                )
              }
              className={`flex-1 text-left px-2 py-1 rounded text-sm truncate ${
                activeSystemPromptId === prompt.id
                  ? 'bg-blue-600/20 text-blue-300'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
              }`}
            >
              {prompt.name}
            </button>
            <button
              onClick={() => setEditingId(editingId === prompt.id ? null : prompt.id)}
              className="p-1 hover:bg-zinc-700 rounded text-zinc-500 hover:text-zinc-300 text-xs"
            >
              Edit
            </button>
            <button
              onClick={() => removeSystemPrompt(prompt.id)}
              className="p-1 hover:bg-zinc-700 rounded text-zinc-500 hover:text-red-400"
            >
              <Trash2 size={12} />
            </button>
          </div>
          {editingId === prompt.id && (
            <div className="p-3 bg-zinc-900 rounded-lg border border-zinc-700 space-y-2">
              <input
                type="text"
                defaultValue={prompt.name}
                onBlur={(e) => updateSystemPrompt(prompt.id, { name: e.target.value })}
                className="w-full bg-zinc-800 border border-zinc-700 rounded px-2 py-1.5 text-sm text-zinc-200 outline-none focus:border-blue-500"
                placeholder="Prompt name"
              />
              <textarea
                defaultValue={prompt.content}
                onBlur={(e) => updateSystemPrompt(prompt.id, { content: e.target.value })}
                rows={6}
                className="w-full bg-zinc-800 border border-zinc-700 rounded px-2 py-1.5 text-sm text-zinc-200 outline-none focus:border-blue-500 resize-y min-h-[80px]"
                placeholder="System prompt content"
              />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
