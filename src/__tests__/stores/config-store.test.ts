import { describe, it, expect, beforeEach } from 'vitest';
import { useConfigStore } from '@/stores/config-store';
import type { SystemPrompt, MCPServerConfig } from '@/lib/types';

function createSystemPrompt(overrides: Partial<SystemPrompt> = {}): SystemPrompt {
  return { id: 'sp-1', name: 'Test Prompt', content: 'You are helpful.', ...overrides };
}

function createMcpServer(overrides: Partial<MCPServerConfig> = {}): MCPServerConfig {
  return {
    id: 'mcp-1',
    name: 'Test MCP',
    type: 'local',
    command: 'npx test-server',
    enabled: true,
    ...overrides,
  };
}

describe('config-store', () => {
  beforeEach(() => {
    useConfigStore.setState({
      apiKey: '',
      namingModelId: '',
      systemPrompts: [],
      activeSystemPromptId: null,
      mcpServers: [],
    });
  });

  describe('setApiKey', () => {
    it('sets the API key', () => {
      useConfigStore.getState().setApiKey('sk-test-key');
      expect(useConfigStore.getState().apiKey).toBe('sk-test-key');
    });

    it('can clear the API key', () => {
      useConfigStore.getState().setApiKey('sk-test-key');
      useConfigStore.getState().setApiKey('');
      expect(useConfigStore.getState().apiKey).toBe('');
    });
  });

  describe('setNamingModelId', () => {
    it('sets the naming model ID', () => {
      useConfigStore.getState().setNamingModelId('model/naming');
      expect(useConfigStore.getState().namingModelId).toBe('model/naming');
    });
  });

  describe('system prompts', () => {
    it('adds a system prompt', () => {
      const prompt = createSystemPrompt();
      useConfigStore.getState().addSystemPrompt(prompt);
      expect(useConfigStore.getState().systemPrompts).toHaveLength(1);
      expect(useConfigStore.getState().systemPrompts[0].name).toBe('Test Prompt');
    });

    it('updates a system prompt', () => {
      useConfigStore.getState().addSystemPrompt(createSystemPrompt());
      useConfigStore.getState().updateSystemPrompt('sp-1', { name: 'Updated Name' });
      expect(useConfigStore.getState().systemPrompts[0].name).toBe('Updated Name');
    });

    it('removes a system prompt', () => {
      useConfigStore.getState().addSystemPrompt(createSystemPrompt({ id: 'a' }));
      useConfigStore.getState().addSystemPrompt(createSystemPrompt({ id: 'b' }));
      useConfigStore.getState().removeSystemPrompt('a');
      expect(useConfigStore.getState().systemPrompts).toHaveLength(1);
      expect(useConfigStore.getState().systemPrompts[0].id).toBe('b');
    });

    it('clears activeSystemPromptId when removing the active prompt', () => {
      useConfigStore.getState().addSystemPrompt(createSystemPrompt({ id: 'active-prompt' }));
      useConfigStore.getState().setActiveSystemPrompt('active-prompt');
      useConfigStore.getState().removeSystemPrompt('active-prompt');
      expect(useConfigStore.getState().activeSystemPromptId).toBeNull();
    });

    it('keeps activeSystemPromptId when removing a different prompt', () => {
      useConfigStore.getState().addSystemPrompt(createSystemPrompt({ id: 'active-prompt' }));
      useConfigStore.getState().addSystemPrompt(createSystemPrompt({ id: 'other' }));
      useConfigStore.getState().setActiveSystemPrompt('active-prompt');
      useConfigStore.getState().removeSystemPrompt('other');
      expect(useConfigStore.getState().activeSystemPromptId).toBe('active-prompt');
    });

    it('sets the active system prompt', () => {
      useConfigStore.getState().setActiveSystemPrompt('some-id');
      expect(useConfigStore.getState().activeSystemPromptId).toBe('some-id');
    });

    it('clears the active system prompt', () => {
      useConfigStore.getState().setActiveSystemPrompt('some-id');
      useConfigStore.getState().setActiveSystemPrompt(null);
      expect(useConfigStore.getState().activeSystemPromptId).toBeNull();
    });
  });

  describe('MCP servers', () => {
    it('adds an MCP server', () => {
      const server = createMcpServer();
      useConfigStore.getState().addMcpServer(server);
      expect(useConfigStore.getState().mcpServers).toHaveLength(1);
    });

    it('updates an MCP server', () => {
      useConfigStore.getState().addMcpServer(createMcpServer());
      useConfigStore.getState().updateMcpServer('mcp-1', { name: 'Updated MCP' });
      expect(useConfigStore.getState().mcpServers[0].name).toBe('Updated MCP');
    });

    it('removes an MCP server', () => {
      useConfigStore.getState().addMcpServer(createMcpServer({ id: 'a' }));
      useConfigStore.getState().addMcpServer(createMcpServer({ id: 'b' }));
      useConfigStore.getState().removeMcpServer('a');
      expect(useConfigStore.getState().mcpServers).toHaveLength(1);
    });

    it('toggles MCP server enabled state', () => {
      useConfigStore.getState().addMcpServer(createMcpServer({ enabled: true }));
      useConfigStore.getState().toggleMcpServer('mcp-1');
      expect(useConfigStore.getState().mcpServers[0].enabled).toBe(false);
      useConfigStore.getState().toggleMcpServer('mcp-1');
      expect(useConfigStore.getState().mcpServers[0].enabled).toBe(true);
    });
  });
});
