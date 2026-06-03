'use client';

import { useState } from 'react';
import AppProvider from "@/components/AppProvider";
import Sidebar from "@/components/Sidebar";
import ChatCanvas from "@/components/ChatCanvas";
import ModelSelector from '@/components/ModelSelector';
import ApiKeyConfig, { SystemPromptConfig } from '@/components/ApiKeyConfig';
import NamingModelSelector from '@/components/NamingModelSelector';
import McpConfig from '@/components/McpConfig';
import DataFileConfig from '@/components/DataFileConfig';
import { ChevronDown } from 'lucide-react';

type SidebarTab = 'chats' | 'settings';

function SettingsSection({
  title,
  icon,
  defaultOpen = true,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="rounded-xl border border-zinc-800/50 bg-zinc-900/50 overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-zinc-800/30 transition-colors"
      >
        <span className="text-zinc-400">{icon}</span>
        <span className="flex-1 text-sm font-medium text-zinc-300">{title}</span>
        <ChevronDown
          size={14}
          className={`text-zinc-500 transition-transform duration-200 ${open ? 'rotate-0' : '-rotate-90'}`}
        />
      </button>
      {open && (
        <div className="px-4 pb-4 pt-0 border-t border-zinc-800/30">
          <div className="pt-4">{children}</div>
        </div>
      )}
    </div>
  );
}

export default function Home() {
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('chats');

  return (
    <AppProvider>
      <div className="flex h-screen overflow-hidden bg-zinc-950">
        <Sidebar tab={sidebarTab} onTabChange={setSidebarTab} />
        {sidebarTab === 'chats' ? (
          <ChatCanvas />
        ) : (
          <div className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden p-6 space-y-4">
            <h2 className="text-base font-semibold text-zinc-200 mb-1">Settings</h2>
            <SettingsSection title="Model" icon={<span className="text-sm">🤖</span>}>
              <ModelSelector />
            </SettingsSection>
            <SettingsSection title="API Keys" icon={<span className="text-sm">🔑</span>}>
              <ApiKeyConfig />
            </SettingsSection>
            <SettingsSection title="Auto-Naming" icon={<span className="text-sm">✏️</span>}>
              <NamingModelSelector />
            </SettingsSection>
            <SettingsSection title="System Prompts" icon={<span className="text-sm">💬</span>} defaultOpen={false}>
              <SystemPromptConfig />
            </SettingsSection>
            <SettingsSection title="MCP Servers" icon={<span className="text-sm">🔧</span>}>
              <McpConfig />
            </SettingsSection>
            <SettingsSection title="Data Storage" icon={<span className="text-sm">💾</span>} defaultOpen={false}>
              <DataFileConfig />
            </SettingsSection>
          </div>
        )}
      </div>
    </AppProvider>
  );
}
