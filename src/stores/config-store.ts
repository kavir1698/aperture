import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SystemPrompt, MCPServerConfig, ProviderType, ProviderConfig } from '@/lib/types';
import { DEFAULT_PROVIDERS } from '@/lib/types';

interface ConfigState {
  apiKey: string;
  apiKeys: Record<ProviderType, string>;
  providers: ProviderConfig[];
  namingModelId: string;
  systemPrompts: SystemPrompt[];
  activeSystemPromptId: string | null;
  mcpServers: MCPServerConfig[];
  setApiKey: (key: string) => void;
  setProviderApiKey: (provider: ProviderType, key: string) => void;
  getApiKeyForModel: (modelProvider: ProviderType) => string;
  setNamingModelId: (id: string) => void;
  addSystemPrompt: (prompt: SystemPrompt) => void;
  updateSystemPrompt: (id: string, prompt: Partial<SystemPrompt>) => void;
  removeSystemPrompt: (id: string) => void;
  setActiveSystemPrompt: (id: string | null) => void;
  addMcpServer: (server: MCPServerConfig) => void;
  updateMcpServer: (id: string, server: Partial<MCPServerConfig>) => void;
  removeMcpServer: (id: string) => void;
  toggleMcpServer: (id: string) => void;
}

export const useConfigStore = create<ConfigState>()(
  persist(
    (set, get) => ({
      apiKey: '',
      apiKeys: { openrouter: '', openai: '', anthropic: '' },
      providers: DEFAULT_PROVIDERS,

      // For backward compat: apiKey is a synced proxy to apiKeys.openrouter
      setApiKey: (apiKey) =>
        set((state) => ({
          apiKey,
          apiKeys: { ...state.apiKeys, openrouter: apiKey },
          providers: state.providers.map((p) =>
            p.id === 'openrouter' ? { ...p, apiKey, enabled: apiKey.length > 0 } : p
          ),
        })),

      setProviderApiKey: (provider, key) =>
        set((state) => {
          const newApiKeys = { ...state.apiKeys, [provider]: key };
          const newProviders = state.providers.map((p) =>
            p.id === provider ? { ...p, apiKey: key, enabled: key.length > 0 } : p
          );
          return {
            apiKeys: newApiKeys,
            providers: newProviders,
            apiKey: provider === 'openrouter' ? key : state.apiKey,
          };
        }),

      getApiKeyForModel: (modelProvider) => {
        const state = get();
        return state.apiKeys[modelProvider] || state.apiKeys.openrouter || '';
      },

      namingModelId: '',
      systemPrompts: [],
      activeSystemPromptId: null,
      mcpServers: [],
      setNamingModelId: (namingModelId) => set({ namingModelId }),
      addSystemPrompt: (prompt) =>
        set((state) => ({ systemPrompts: [...state.systemPrompts, prompt] })),
      updateSystemPrompt: (id, prompt) =>
        set((state) => ({
          systemPrompts: state.systemPrompts.map((p) =>
            p.id === id ? { ...p, ...prompt } : p
          ),
        })),
      removeSystemPrompt: (id) =>
        set((state) => ({
          systemPrompts: state.systemPrompts.filter((p) => p.id !== id),
          activeSystemPromptId:
            state.activeSystemPromptId === id ? null : state.activeSystemPromptId,
        })),
      setActiveSystemPrompt: (id) => set({ activeSystemPromptId: id }),
      addMcpServer: (server) =>
        set((state) => ({ mcpServers: [...state.mcpServers, server] })),
      updateMcpServer: (id, server) =>
        set((state) => ({
          mcpServers: state.mcpServers.map((s) =>
            s.id === id ? { ...s, ...server } : s
          ),
        })),
      removeMcpServer: (id) =>
        set((state) => ({
          mcpServers: state.mcpServers.filter((s) => s.id !== id),
        })),
      toggleMcpServer: (id) =>
        set((state) => ({
          mcpServers: state.mcpServers.map((s) =>
            s.id === id ? { ...s, enabled: !s.enabled } : s
          ),
        })),
    }),
    {
      name: 'aperture-config',
      partialize: (state) => ({
        apiKey: state.apiKey,
        apiKeys: state.apiKeys,
        providers: state.providers,
        namingModelId: state.namingModelId,
        systemPrompts: state.systemPrompts,
        activeSystemPromptId: state.activeSystemPromptId,
        mcpServers: state.mcpServers,
      }),
      merge: (persisted, current) => {
        const p = persisted as Partial<ConfigState>;
        return {
          ...current,
          ...p,
          apiKey: p.apiKey || current.apiKey,
          apiKeys: p.apiKeys || current.apiKeys,
          providers: p.providers || current.providers,
          namingModelId: p.namingModelId || current.namingModelId,
          systemPrompts: p.systemPrompts || current.systemPrompts,
          activeSystemPromptId: p.activeSystemPromptId ?? current.activeSystemPromptId,
          mcpServers: p.mcpServers || current.mcpServers,
        };
      },
    }
  )
);
