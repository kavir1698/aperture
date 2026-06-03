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

type SidebarTab = 'chats' | 'settings';

export default function Home() {
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('chats');

  return (
    <AppProvider>
      <div className="flex h-screen overflow-hidden bg-zinc-950">
        <Sidebar tab={sidebarTab} onTabChange={setSidebarTab} />
        {sidebarTab === 'chats' ? (
          <ChatCanvas />
        ) : (
          <div className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden p-6 space-y-6">
            <h2 className="text-lg font-semibold text-zinc-200">Settings</h2>
            <ModelSelector />
            <ApiKeyConfig />
            <NamingModelSelector />
            <SystemPromptConfig />
            <McpConfig />
            <DataFileConfig />
          </div>
        )}
      </div>
    </AppProvider>
  );
}
