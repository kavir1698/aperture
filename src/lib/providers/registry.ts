import type { ProviderType, AIModel } from '@/lib/types';
import { ANTHROPIC_MODELS } from './anthropic';

export function getProviderForModel(modelId: string): ProviderType {
  if (modelId.includes('/')) {
    const prefix = modelId.split('/')[0].toLowerCase();
    if (prefix === 'openai' || prefix === 'anthropic') {
      // Only openrouter models use the provider/id format
      return 'openrouter';
    }
    return 'openrouter';
  }
  if (ANTHROPIC_MODELS.some((m) => m.id === modelId)) {
    return 'anthropic';
  }
  if (modelId.startsWith('gpt-') || modelId.startsWith('o1') || modelId.startsWith('o3')) {
    return 'openai';
  }
  return 'openrouter';
}

export function fetchModelsForProvider(
  provider: ProviderType,
  apiKey: string
): Promise<AIModel[]> {
  switch (provider) {
    case 'openrouter':
      return fetchOpenRouterModels(apiKey);
    case 'openai':
      return fetchOpenAIModels(apiKey);
    case 'anthropic':
      return Promise.resolve(ANTHROPIC_MODELS);
    default:
      return Promise.resolve([]);
  }
}

async function fetchOpenRouterModels(apiKey: string): Promise<AIModel[]> {
  const res = await fetch('https://openrouter.ai/api/v1/models?output_modalities=all', {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'HTTP-Referer': 'http://localhost:3000',
      'X-Title': 'Aperture',
    },
  });
  if (!res.ok) return [];
  const data = await res.json();
  return (data.data || []).map((m: Record<string, unknown>) => ({
    ...m,
    provider: 'openrouter' as ProviderType,
  }));
}

async function fetchOpenAIModels(apiKey: string): Promise<AIModel[]> {
  const res = await fetch('https://api.openai.com/v1/models', {
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
  });
  if (!res.ok) return [];
  const data = await res.json();
  const chatModels = (data.data || []).filter(
    (m: Record<string, unknown>) =>
      typeof m.id === 'string' &&
      (m.id.startsWith('gpt-') || m.id.startsWith('o1') || m.id.startsWith('o3'))
  );
  return chatModels.map((m: Record<string, unknown>) => ({
    id: m.id as string,
    name: (m.id as string).replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    provider: 'openai' as ProviderType,
  }));
}
