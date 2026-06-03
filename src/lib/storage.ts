import fs from 'node:fs';
import path from 'node:path';
import type { ChatSession, MCPServerConfig, SystemPrompt, ProviderType, ProviderConfig } from '@/lib/types';

export interface PersistedData {
  config: {
    apiKey: string;
    apiKeys: Record<ProviderType, string>;
    providers: ProviderConfig[];
    namingModelId: string;
    systemPrompts: SystemPrompt[];
    activeSystemPromptId: string | null;
    mcpServers: MCPServerConfig[];
    selectedModelId: string;
    configFilePath: string | null;
  };
  chats: {
    sessions: ChatSession[];
    activeChatId: string | null;
  };
}

const BOOTSTRAP_PATH = (() => {
  if (process.env.APERTURE_DATA_FILE) return process.env.APERTURE_DATA_FILE;
  const dir = process.env.APERTURE_DATA_DIR || process.cwd();
  return path.join(dir, 'aperture-data.json');
})();

function readJson(filePath: string): Record<string, unknown> | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch {
    return null;
  }
}

function writeJson(filePath: string, data: unknown): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

export function loadData(): { data: PersistedData | null; filePath: string } {
  const bootstrap = readJson(BOOTSTRAP_PATH);
  const cfgPath = typeof bootstrap?.config === 'object' && bootstrap.config !== null
    ? (bootstrap.config as Record<string, unknown>).configFilePath as string | null | undefined
    : undefined;

  if (cfgPath && typeof cfgPath === 'string' && cfgPath !== BOOTSTRAP_PATH) {
    const actual = readJson(cfgPath);
    if (actual) {
      return { data: normalizeData(actual), filePath: cfgPath };
    }
    return { data: null, filePath: BOOTSTRAP_PATH };
  }

  return { data: bootstrap ? normalizeData(bootstrap) : null, filePath: BOOTSTRAP_PATH };
}

export function saveData(data: PersistedData): string {
  const cfgPath = data.config.configFilePath;
  const targetPath = (cfgPath && cfgPath !== BOOTSTRAP_PATH) ? cfgPath : BOOTSTRAP_PATH;

  writeJson(targetPath, data);

  if (targetPath !== BOOTSTRAP_PATH) {
    const pointer = { config: { configFilePath: targetPath } };
    writeJson(BOOTSTRAP_PATH, pointer);
  }

  return targetPath;
}

export function moveToPath(data: PersistedData, newPath: string): string {
  const oldPath = data.config.configFilePath;
  const updatedData = { ...data, config: { ...data.config, configFilePath: newPath } };
  writeJson(newPath, updatedData);
  const pointer = { config: { configFilePath: newPath } };
  writeJson(BOOTSTRAP_PATH, pointer);
  if (oldPath && oldPath !== newPath && oldPath !== BOOTSTRAP_PATH) {
    try { fs.unlinkSync(oldPath); } catch { /* best effort */ }
  }
  return newPath;
}

function normalizeData(data: Partial<PersistedData>): PersistedData {
  const apiKey = data.config?.apiKey ?? '';
  const apiKeys = data.config?.apiKeys ?? { openrouter: apiKey, openai: '', anthropic: '' };
  const providers = data.config?.providers ?? [
    { id: 'openrouter' as ProviderType, name: 'OpenRouter', apiKey: apiKey || apiKeys.openrouter || '', enabled: (apiKey || apiKeys.openrouter || '').length > 0 },
    { id: 'openai' as ProviderType, name: 'OpenAI', apiKey: apiKeys.openai || '', enabled: (apiKeys.openai || '').length > 0 },
    { id: 'anthropic' as ProviderType, name: 'Anthropic', apiKey: apiKeys.anthropic || '', enabled: (apiKeys.anthropic || '').length > 0 },
  ];
  return {
    config: {
      apiKey,
      apiKeys,
      providers,
      namingModelId: data.config?.namingModelId ?? '',
      systemPrompts: data.config?.systemPrompts ?? [],
      activeSystemPromptId: data.config?.activeSystemPromptId ?? null,
      mcpServers: data.config?.mcpServers ?? [],
      selectedModelId: data.config?.selectedModelId ?? 'deepseek/deepseek-v4-flash',
      configFilePath: data.config?.configFilePath ?? null,
    },
    chats: {
      sessions: data.chats?.sessions ?? [],
      activeChatId: data.chats?.activeChatId ?? null,
    },
  };
}
