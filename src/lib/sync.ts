'use client';

import { useEffect, useRef } from 'react';
import { useConfigStore } from '@/stores/config-store';
import { useChatStore } from '@/stores/chat-store';
import { useModelStore } from '@/stores/model-store';
import type { PersistedData } from '@/lib/storage';

let currentFilePath = '';

export function getDataFilePath(): string {
  return currentFilePath;
}

export function useFileSync() {
  const initialized = useRef(false);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const trackedFilePath = useRef<string | null>(null);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    fetch('/api/data')
      .then((res) => res.json())
      .then(({ data, filePath }: { data: PersistedData | null; filePath: string }) => {
        currentFilePath = filePath;
        trackedFilePath.current = data?.config?.configFilePath ?? null;

        if (!data) return;

        const configState = useConfigStore.getState();
        configState.setApiKey(data.config.apiKey || configState.apiKey);

        if (data.config.apiKeys) {
          configState.setProviderApiKey('openai', data.config.apiKeys.openai || '');
          configState.setProviderApiKey('anthropic', data.config.apiKeys.anthropic || '');
        }

        if (data.config.namingModelId) configState.setNamingModelId(data.config.namingModelId);

        if (data.config.systemPrompts.length > 0) {
          data.config.systemPrompts.forEach((p) => {
            const existing = configState.systemPrompts.find((sp) => sp.id === p.id);
            if (!existing) configState.addSystemPrompt(p);
          });
        }
        if (data.config.activeSystemPromptId !== undefined) {
          configState.setActiveSystemPrompt(data.config.activeSystemPromptId);
        }
        if (data.config.mcpServers.length > 0) {
          const existing = configState.mcpServers.map((s) => s.id);
          data.config.mcpServers.forEach((s) => {
            if (!existing.includes(s.id)) configState.addMcpServer(s);
          });
        }
        if (data.config.selectedModelId) {
          useModelStore.getState().setSelectedModelId(data.config.selectedModelId);
        }

        if (data.chats.sessions.length > 0) {
          useChatStore.setState({
            sessions: data.chats.sessions,
            activeChatId: data.chats.activeChatId,
          });
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const flush = () => {
      const configState = useConfigStore.getState();
      const chatState = useChatStore.getState();
      const modelState = useModelStore.getState();

      const payload: PersistedData = {
        config: {
          apiKey: configState.apiKey,
          apiKeys: configState.apiKeys,
          providers: configState.providers,
          namingModelId: configState.namingModelId,
          systemPrompts: configState.systemPrompts,
          activeSystemPromptId: configState.activeSystemPromptId,
          mcpServers: configState.mcpServers,
          selectedModelId: modelState.selectedModelId,
          configFilePath: trackedFilePath.current,
        },
        chats: {
          sessions: chatState.sessions,
          activeChatId: chatState.activeChatId,
        },
      };

      fetch('/api/data', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true,
      }).then((res) => res.json()).then((r: { filePath?: string }) => {
        if (r.filePath) currentFilePath = r.filePath;
      }).catch(() => {});

      dirty.current = false;
    };

    const debouncedSave = () => {
      dirty.current = true;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(flush, 2000);
    };

    const unsubConfig = useConfigStore.subscribe(debouncedSave);
    const unsubChat = useChatStore.subscribe(debouncedSave);
    const unsubModel = useModelStore.subscribe(debouncedSave);

    const handleBeforeUnload = () => {
      if (dirty.current) flush();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      unsubConfig();
      unsubChat();
      unsubModel();
      if (timer.current) clearTimeout(timer.current);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, []);
}
