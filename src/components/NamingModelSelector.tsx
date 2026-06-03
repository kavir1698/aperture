'use client';

import { useState, useRef } from 'react';
import {
  Search,
  ChevronDown,
  Tag,
} from 'lucide-react';
import { useModelStore } from '@/stores/model-store';
import { useConfigStore } from '@/stores/config-store';
import { cn } from '@/lib/utils';
import type { ProviderType } from '@/lib/types';

const PROVIDER_LABELS: Record<ProviderType, { label: string; classes: string }> = {
  openrouter: { label: 'OR', classes: 'bg-blue-600/20 text-blue-400 border-blue-600/30' },
  openai: { label: 'OpenAI', classes: 'bg-green-600/20 text-green-400 border-green-600/30' },
  anthropic: { label: 'Claude', classes: 'bg-orange-600/20 text-orange-400 border-orange-600/30' },
};

export default function NamingModelSelector() {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const { models } = useModelStore();
  const { namingModelId, setNamingModelId } = useConfigStore();

  const filtered = models.filter(
    (m) =>
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      m.id.toLowerCase().includes(search.toLowerCase())
  );

  const selected = models.find((m) => m.id === namingModelId);

  return (
    <div className="relative" ref={containerRef}>
      <div className="flex items-center gap-2 text-sm font-medium text-zinc-400 uppercase tracking-wider mb-2">
        <Tag size={14} />
        Naming Model
      </div>
      <p className="text-xs text-zinc-500 mb-2">
        Optional: select a model to auto-name conversations. Leave empty to keep manual naming.
      </p>
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-2 px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm text-zinc-200 hover:border-zinc-600 transition-colors"
      >
        <Tag size={14} className="text-yellow-400 shrink-0" />
        <span className="truncate flex-1 text-left">
          {selected?.name || 'None (manual naming)'}
        </span>
        <ChevronDown size={14} className="text-zinc-500 shrink-0" />
      </button>

      {open && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-zinc-800 border border-zinc-700 rounded-lg shadow-xl z-50 max-h-96 overflow-hidden flex flex-col">
          <div className="p-2 border-b border-zinc-700">
            <div className="flex items-center gap-2 px-2 py-1.5 bg-zinc-900 rounded">
              <Search size={14} className="text-zinc-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search models..."
                className="bg-transparent text-sm text-zinc-200 outline-none flex-1 placeholder:text-zinc-500"
                autoFocus
              />
            </div>
          </div>
          <div className="overflow-y-auto flex-1">
            <button
              onClick={() => {
                setNamingModelId('');
                setOpen(false);
                setSearch('');
              }}
              className={cn(
                'w-full text-left px-3 py-2 text-sm hover:bg-zinc-700/50 transition-colors',
                !namingModelId && 'bg-blue-600/20 text-blue-300'
              )}
            >
              <div className="font-medium text-zinc-200">None (manual naming)</div>
            </button>
            {filtered.length === 0 ? (
              <div className="p-4 text-sm text-zinc-500 text-center">
                No models found
              </div>
            ) : (
              filtered.map((m) => (
                <button
                  key={m.id}
                  onClick={() => {
                    setNamingModelId(m.id);
                    setOpen(false);
                    setSearch('');
                  }}
                  className={cn(
                    'w-full text-left px-3 py-2 text-sm hover:bg-zinc-700/50 transition-colors',
                    m.id === namingModelId && 'bg-blue-600/20 text-blue-300'
                  )}
                >
                  <div className="flex items-center gap-1.5">
                    <span className="font-medium text-zinc-200 truncate">{m.name}</span>
                    {m.provider && PROVIDER_LABELS[m.provider] && (
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full border leading-none shrink-0 ${PROVIDER_LABELS[m.provider].classes}`}>
                        {PROVIDER_LABELS[m.provider].label}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-zinc-500 truncate">{m.id}</div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
