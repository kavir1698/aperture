import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SystemPrompt, MCPServerConfig } from '@/lib/types';

interface ConfigState {
  apiKey: string;
  namingModelId: string;
  systemPrompts: SystemPrompt[];
  activeSystemPromptId: string | null;
  mcpServers: MCPServerConfig[];
  setApiKey: (key: string) => void;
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
    (set) => ({
      apiKey: '',
      namingModelId: '',
      systemPrompts: [],
      activeSystemPromptId: null,
      mcpServers: [],
      setApiKey: (apiKey) => set({ apiKey }),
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
        namingModelId: state.namingModelId,
        systemPrompts: state.systemPrompts,
        activeSystemPromptId: state.activeSystemPromptId,
        mcpServers: state.mcpServers,
      }),
    }
  )
);
