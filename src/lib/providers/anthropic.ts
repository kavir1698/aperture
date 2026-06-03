export const ANTHROPIC_ENDPOINT = 'https://api.anthropic.com/v1/messages';

export const ANTHROPIC_MODELS = [
  {
    id: 'claude-sonnet-4-20250514',
    name: 'Claude Sonnet 4',
    provider: 'anthropic' as const,
    pricing: { prompt: '0.000003', completion: '0.000015', image: '0' },
  },
  {
    id: 'claude-3-5-sonnet-latest',
    name: 'Claude 3.5 Sonnet',
    provider: 'anthropic' as const,
    pricing: { prompt: '0.000003', completion: '0.000015', image: '0' },
  },
  {
    id: 'claude-3-5-haiku-latest',
    name: 'Claude 3.5 Haiku',
    provider: 'anthropic' as const,
    pricing: { prompt: '0.0000008', completion: '0.000004', image: '0' },
  },
  {
    id: 'claude-opus-4-20250514',
    name: 'Claude Opus 4',
    provider: 'anthropic' as const,
    pricing: { prompt: '0.000015', completion: '0.000075', image: '0' },
  },
];

export function getAnthropicHeaders(apiKey: string): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'x-api-key': apiKey,
    'anthropic-version': '2023-06-01',
  };
}

export interface AnthropicContentBlock {
  type: 'text' | 'image';
  text?: string;
  source?: { type: 'base64'; media_type: string; data: string };
}

export function buildAnthropicMessages(
  systemContent: string | null,
  userMessage: Record<string, unknown>
): {
  system?: string;
  messages: AnthropicMessage[];
} {
  const messages: AnthropicMessage[] = [];

  let role: 'user' | 'assistant' = 'user';
  if (userMessage.role === 'assistant') {
    role = 'assistant';
  }

  const content = userMessage.content;

  if (Array.isArray(content)) {
    const blocks: AnthropicContentBlock[] = [];
    for (const item of content as Record<string, unknown>[]) {
      if (item.type === 'text' && typeof item.text === 'string') {
        blocks.push({ type: 'text', text: item.text });
      } else if (item.type === 'image_url') {
        const imageUrl = item.image_url as Record<string, string> | undefined;
        if (imageUrl?.url?.startsWith('data:image/')) {
          const [mimePart, data] = imageUrl.url.replace('data:', '').split(';base64,');
          blocks.push({
            type: 'image',
            source: { type: 'base64', media_type: mimePart, data },
          });
        }
      }
    }
    messages.push({ role, content: blocks });
  } else if (typeof content === 'string') {
    messages.push({ role, content });
  }

  return {
    system: systemContent || undefined,
    messages,
  };
}

interface AnthropicMessage {
  role: 'user' | 'assistant';
  content: string | AnthropicContentBlock[];
}

export function parseAnthropicStreamEvent(
  eventType: string,
  data: string
): string | null {
  try {
    const parsed = JSON.parse(data);
    // Convert Anthropic SSE event to OpenAI-compatible SSE format
    if (eventType === 'content_block_delta') {
      if (parsed.delta?.type === 'text_delta' && parsed.delta?.text) {
        return JSON.stringify({
          choices: [{ delta: { content: parsed.delta.text } }],
        });
      }
    } else if (eventType === 'content_block_start') {
      if (parsed.content_block?.type === 'text') {
        return JSON.stringify({
          choices: [{ delta: { content: '' } }],
        });
      }
    } else if (eventType === 'message_delta') {
      if (parsed.usage) {
        return JSON.stringify({
          type: 'usage',
          usage: {
            prompt_tokens: parsed.usage.input_tokens || 0,
            completion_tokens: parsed.usage.output_tokens || 0,
            total_tokens: (parsed.usage.input_tokens || 0) + (parsed.usage.output_tokens || 0),
          },
        });
      }
    } else if (eventType === 'message_start') {
      return JSON.stringify({
        choices: [{ delta: { role: 'assistant' }, message: parsed.message }],
      });
    }
  } catch {
    // ignore parse errors
  }
  return null;
}
