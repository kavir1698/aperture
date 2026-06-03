export type ProviderType = 'openrouter' | 'openai' | 'anthropic';

export interface ProviderConfig {
  id: ProviderType;
  name: string;
  apiKey: string;
  enabled: boolean;
}

export const DEFAULT_PROVIDERS: ProviderConfig[] = [
  { id: 'openrouter', name: 'OpenRouter', apiKey: '', enabled: false },
  { id: 'openai', name: 'OpenAI', apiKey: '', enabled: false },
  { id: 'anthropic', name: 'Anthropic', apiKey: '', enabled: false },
];

export const PROVIDER_META: Record<ProviderType, { name: string; placeholder: string; icon: string }> = {
  openrouter: { name: 'OpenRouter', placeholder: 'sk-or-v1-...', icon: '🔀' },
  openai: { name: 'OpenAI', placeholder: 'sk-proj-...', icon: '🧠' },
  anthropic: { name: 'Anthropic', placeholder: 'sk-ant-...', icon: '🧪' },
};

export interface AIModel {
  id: string;
  name: string;
  provider: ProviderType;
  description?: string;
  context_length?: number;
  pricing?: { prompt: string; completion: string; image: string };
  architecture?: { modality: string; tokenizer: string; input_modalities?: string[]; output_modalities?: string[] };
}

export type OpenRouterModel = AIModel;

export interface SystemPrompt {
  id: string;
  name: string;
  content: string;
}

export interface MCPServerConfig {
  id: string;
  name: string;
  type: 'local' | 'remote';
  command?: string;
  url?: string;
  enabled: boolean;
}

export interface MCPTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export interface TokenUsage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}

export interface ChatMessage {
  id: string;
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  images?: string[];
  files?: { name: string; content: string }[];
  toolCalls?: ToolCall[];
  toolCallId?: string;
  timestamp: number;
  edited?: boolean;
  tokensUsed?: TokenUsage;
}

export interface ToolCall {
  id: string;
  function: { name: string; arguments: string };
}

export interface ToolResult {
  toolCallId: string;
  role: 'tool';
  content: string;
}

export interface ChatSession {
  id: string;
  name: string;
  messages: ChatMessage[];
  modelId: string;
  systemPromptId?: string;
  createdAt: number;
  updatedAt: number;
}
