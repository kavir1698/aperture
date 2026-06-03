'use client';

import { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { Search, X, MessageSquare } from 'lucide-react';
import { useChatStore } from '@/stores/chat-store';

interface SearchResult {
  sessionId: string;
  sessionName: string;
  matchType: 'name' | 'message';
  matchText: string;
  messageRole?: string;
  messageTimestamp?: number;
}

function getMessageSnippet(content: string, query: string, maxLen: number = 80): string {
  const lower = content.toLowerCase();
  const idx = lower.indexOf(query);
  if (idx === -1) return content.slice(0, maxLen);

  const start = Math.max(0, idx - 20);
  const end = Math.min(content.length, idx + query.length + 30);
  let snippet = content.slice(start, end);
  if (start > 0) snippet = '...' + snippet;
  if (end < content.length) snippet += '...';
  return snippet;
}

function highlightMatch(text: string, query: string) {
  if (!query) return text;
  const lower = text.toLowerCase();
  const idx = lower.indexOf(query);
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-yellow-500/30 text-yellow-200 rounded px-0.5">{text.slice(idx, idx + query.length)}</mark>
      {text.slice(idx + query.length)}
    </>
  );
}

export default function ChatSearch() {
  const sessions = useChatStore((s) => s.sessions);
  const setActiveChat = useChatStore((s) => s.setActiveChat);

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    debounceRef.current = setTimeout(() => {
      setDebouncedQuery(query);
    }, 200);
    return () => {
      if (debounceRef.current !== undefined) clearTimeout(debounceRef.current);
    };
  }, [query]);

  const results = useMemo<SearchResult[]>(() => {
    const q = debouncedQuery.trim().toLowerCase();
    if (!q || q.length < 2) return [];

    const items: SearchResult[] = [];

    for (const session of sessions) {
      if (session.name.toLowerCase().includes(q)) {
        items.push({
          sessionId: session.id,
          sessionName: session.name,
          matchType: 'name',
          matchText: session.name,
        });
      }
      for (const msg of session.messages) {
        if (msg.role === 'tool') continue;
        if (msg.content.toLowerCase().includes(q)) {
          items.push({
            sessionId: session.id,
            sessionName: session.name,
            matchType: 'message',
            matchText: getMessageSnippet(msg.content, q),
            messageRole: msg.role,
            messageTimestamp: msg.timestamp,
          });
        }
      }
    }

    return items.slice(0, 30);
  }, [debouncedQuery, sessions]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen || results.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((i) => (i + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((i) => (i - 1 + results.length) % results.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const result = results[selectedIndex];
      if (result) {
        setActiveChat(result.sessionId);
        setQuery('');
        setIsOpen(false);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
      inputRef.current?.blur();
    }
  };

  const handleSelect = useCallback(
    (sessionId: string) => {
      setActiveChat(sessionId);
      setQuery('');
      setIsOpen(false);
    },
    [setActiveChat]
  );

  const showDropdown = isOpen && debouncedQuery.length >= 2 && results.length > 0;

  const grouped = useMemo(() => {
    const map = new Map<string, SearchResult[]>();
    for (const r of results) {
      const existing = map.get(r.sessionId);
      if (existing) {
        existing.push(r);
      } else {
        map.set(r.sessionId, [r]);
      }
    }
    return map;
  }, [results]);

  return (
    <div ref={containerRef} className="relative px-3 py-2">
      <div className="flex items-center gap-2 bg-zinc-800 rounded-lg px-2.5 py-1.5 border border-zinc-700 focus-within:border-blue-500/50 transition-colors">
        <Search size={14} className="text-zinc-500 shrink-0" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setSelectedIndex(0);
            setIsOpen(true);
          }}
          onFocus={() => {
            if (debouncedQuery.length >= 2) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Search chats..."
          className="flex-1 bg-transparent text-sm text-zinc-200 placeholder-zinc-500 outline-none"
        />
        {query && (
          <button
            onClick={() => {
              setQuery('');
              setIsOpen(false);
              inputRef.current?.focus();
            }}
            className="p-0.5 hover:bg-zinc-600 rounded text-zinc-500 hover:text-zinc-300"
          >
            <X size={12} />
          </button>
        )}
      </div>

      {showDropdown && (
        <div className="absolute left-3 right-3 top-full mt-1 bg-zinc-900 border border-zinc-700 rounded-lg shadow-xl overflow-hidden z-50 max-h-72 overflow-y-auto">
          {Array.from(grouped.entries()).map(([sessionId, items]) => {
            const session = items[0];
            return (
              <div key={sessionId}>
                <button
                  className={`w-full text-left px-3 py-1.5 flex items-center gap-2 text-xs font-medium text-zinc-400 hover:bg-zinc-800 transition-colors ${
                    results[selectedIndex]?.sessionId === sessionId ? 'bg-zinc-800' : ''
                  }`}
                  onClick={() => handleSelect(sessionId)}
                >
                  <MessageSquare size={12} />
                  <span className="truncate">{highlightMatch(session.sessionName, debouncedQuery)}</span>
                </button>
                {items
                  .filter((r) => r.matchType === 'message')
                  .slice(0, 3)
                  .map((item, idx) => {
                    const resultIdx = results.indexOf(item);
                    return (
                      <button
                        key={`${item.sessionId}-msg-${idx}`}
                        className={`w-full text-left pl-9 pr-3 py-1 flex items-start gap-2 text-xs transition-colors ${
                          selectedIndex === resultIdx
                            ? 'bg-blue-600/20 text-zinc-200'
                            : 'text-zinc-500 hover:bg-zinc-800 hover:text-zinc-300'
                        }`}
                        onClick={() => handleSelect(item.sessionId)}
                      >
                        <span className="text-zinc-600 shrink-0 mt-0.5">
                          {item.messageRole === 'user' ? 'You:' : 'AI:'}
                        </span>
                        <span className="truncate">{highlightMatch(item.matchText, debouncedQuery)}</span>
                      </button>
                    );
                  })}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
