'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { Settings, MessageSquare, PanelLeftClose, PanelLeft } from 'lucide-react';
import SessionList from './SessionList';

type Tab = 'chats' | 'settings';

interface SidebarProps {
  tab: Tab;
  onTabChange: (tab: Tab) => void;
}

const MIN_SIDEBAR_WIDTH = 200;
const MAX_SIDEBAR_WIDTH = 480;
const DEFAULT_SIDEBAR_WIDTH = 320;
const COLLAPSED_WIDTH = 48;

export default function Sidebar({ tab, onTabChange }: SidebarProps) {
  const [sidebarWidth, setSidebarWidth] = useState(DEFAULT_SIDEBAR_WIDTH);
  const [resizing, setResizing] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const sidebarRef = useRef<HTMLDivElement>(null);

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!resizing || !sidebarRef.current) return;
      const rect = sidebarRef.current.getBoundingClientRect();
      const newWidth = e.clientX - rect.left;
      setSidebarWidth(Math.max(MIN_SIDEBAR_WIDTH, Math.min(MAX_SIDEBAR_WIDTH, newWidth)));
    },
    [resizing]
  );

  const handleMouseUp = useCallback(() => {
    setResizing(false);
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
  }, []);

  useEffect(() => {
    if (resizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
    }
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [resizing, handleMouseMove, handleMouseUp]);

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
          onClick={() => onTabChange('chats')}
          className={`p-1.5 rounded-lg transition-colors ${
            tab === 'chats' ? 'bg-zinc-700 text-zinc-200' : 'text-zinc-500 hover:text-zinc-300'
          }`}
        >
          <MessageSquare size={18} />
        </button>
        <button
          onClick={() => onTabChange('settings')}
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
    <div
      ref={sidebarRef}
      className="flex flex-col bg-zinc-900 border-r border-zinc-800 shrink-0 relative group/sidebar"
      style={{ width: sidebarWidth }}
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800">
        <div className="flex items-center gap-2">
          <img
            src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%233b82f6' stroke-width='2'%3E%3Cpath d='M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z'/%3E%3C/svg%3E"
            alt="Aperture logo"
            className="w-5 h-5"
          />
          <span className="text-sm font-bold text-zinc-200">Aperture</span>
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
          onClick={() => onTabChange('chats')}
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
          onClick={() => onTabChange('settings')}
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
        <SessionList />
      </div>

      {/* Resize handle */}
      <div
        className="absolute top-0 right-0 w-1.5 h-full cursor-col-resize z-10
                   opacity-0 group-hover/sidebar:opacity-100 hover:opacity-100
                   transition-opacity"
        onMouseDown={(e) => {
          e.preventDefault();
          setResizing(true);
        }}
      >
        {/* Visual indicator on hover */}
        <div className="absolute top-0 right-0 w-0.5 h-full bg-blue-500/50 rounded-full opacity-0 group-hover/sidebar:opacity-100" />
      </div>
    </div>
  );
}
