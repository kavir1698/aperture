export interface OpenAIChatPayload {
  model: string;
  messages: Record<string, unknown>[];
  stream: boolean;
  modalities?: string[];
  tools?: Record<string, unknown>[];
  temperature?: number;
  max_tokens?: number;
}

export function getOpenAICompatibleEndpoint(providerId: string): string {
  switch (providerId) {
    case 'openrouter':
      return 'https://openrouter.ai/api/v1/chat/completions';
    case 'openai':
      return 'https://api.openai.com/v1/chat/completions';
    default:
      return '';
  }
}

export function getOpenAICompatibleModelsEndpoint(providerId: string): string {
  switch (providerId) {
    case 'openrouter':
      return 'https://openrouter.ai/api/v1/models?output_modalities=all';
    case 'openai':
      return 'https://api.openai.com/v1/models';
    default:
      return '';
  }
}

export function getOpenAICompatibleHeaders(
  apiKey: string,
  providerId: string,
  referer?: string | null
): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey}`,
  };

  if (providerId === 'openrouter') {
    headers['HTTP-Referer'] = referer || 'http://localhost:3000';
    headers['X-Title'] = 'Aperture';
  }

  return headers;
}

export function formatOpenAIMessageToClient(
  parsed: Record<string, unknown>
): Record<string, unknown> | null {
  const choices = parsed.choices as unknown[] | undefined;
  const choice = choices?.[0] as Record<string, unknown> | undefined;
  if (!choice) return null;

  return {
    type: 'openai',
    delta: choice.delta || {},
    message: choice.message || {},
    usage: parsed.usage ?? null,
  };
}
