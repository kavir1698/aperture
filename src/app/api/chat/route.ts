import { NextRequest } from 'next/server';
import { getProviderForModel } from '@/lib/providers/registry';
import {
  getOpenAICompatibleEndpoint,
  getOpenAICompatibleHeaders,
} from '@/lib/providers/openai-compatible';
import {
  ANTHROPIC_ENDPOINT,
  getAnthropicHeaders,
  buildAnthropicMessages,
  parseAnthropicStreamEvent,
} from '@/lib/providers/anthropic';
import type { ProviderType } from '@/lib/types';

export async function POST(request: NextRequest) {
  const body = await request.json();
  const apiKey = request.headers.get('x-openrouter-key') || body.apiKey;
  const {
    model,
    messages,
    modalities,
    tools,
    temperature,
    max_tokens: maxTokens,
    stream: requestStream,
    provider: explicitProvider,
  } = body;

  const shouldStream = requestStream !== false;
  const provider: ProviderType = explicitProvider || getProviderForModel(model || '');

  if (!apiKey) {
    return new Response(JSON.stringify({ error: 'API key required' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (provider === 'anthropic') {
    return handleAnthropicRequest(body, apiKey, shouldStream);
  }

  return handleOpenAICompatibleRequest(body, apiKey, provider, shouldStream, request);
}

async function handleOpenAICompatibleRequest(
  body: Record<string, unknown>,
  apiKey: string,
  provider: string,
  shouldStream: boolean,
  request: NextRequest
) {
  const endpoint = getOpenAICompatibleEndpoint(provider);
  const headers = getOpenAICompatibleHeaders(
    apiKey,
    provider,
    request.headers.get('referer')
  );

  const payload: Record<string, unknown> = {
    model: body.model,
    messages: body.messages,
    stream: shouldStream,
  };

  if (body.modalities) payload.modalities = body.modalities;
  if (body.tools && Array.isArray(body.tools) && body.tools.length) payload.tools = body.tools;
  if (body.temperature !== undefined) payload.temperature = body.temperature;
  if (body.max_tokens !== undefined) payload.max_tokens = body.max_tokens;

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errorText = await res.text();
      return new Response(errorText, {
        status: res.status,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (!shouldStream) {
      const data = await res.json();
      return new Response(JSON.stringify(data), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const reader = res.body?.getReader();
        if (!reader) {
          controller.close();
          return;
        }

        let buffer = '';
        let hasToolCalls = false;
        const toolCallsMap = new Map<number, { id: string; name: string; arguments: string }>();
        let lastUsage: Record<string, number> | null = null;

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += new TextDecoder().decode(value);
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';

            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed || !trimmed.startsWith('data: ')) continue;
              const data = trimmed.slice(6);

              if (data === '[DONE]') {
                controller.enqueue(encoder.encode('data: [DONE]\n\n'));
                continue;
              }

              try {
                const parsed = JSON.parse(data);
                const choice = parsed.choices?.[0];

                if (parsed.usage) {
                  lastUsage = parsed.usage;
                }

                if (choice?.delta?.tool_calls) {
                  hasToolCalls = true;
                  for (const tc of choice.delta.tool_calls) {
                    const existing = toolCallsMap.get(tc.index) || {
                      id: '',
                      name: '',
                      arguments: '',
                    };
                    if (tc.id) existing.id = tc.id;
                    if (tc.function?.name) existing.name += tc.function.name;
                    if (tc.function?.arguments)
                      existing.arguments += tc.function.arguments;
                    toolCallsMap.set(tc.index, existing);
                  }
                }

                controller.enqueue(encoder.encode(`data: ${data}\n\n`));
              } catch {
                controller.enqueue(encoder.encode(`data: ${data}\n\n`));
              }
            }
          }

          if (buffer.trim().startsWith('data: ') && buffer.trim().slice(6) !== '[DONE]') {
            try {
              const parsed = JSON.parse(buffer.trim().slice(6));
              if (parsed.usage) lastUsage = parsed.usage;
            } catch {}
          }

          if (lastUsage) {
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ type: 'usage', usage: lastUsage })}\n\n`)
            );
          }

          if (hasToolCalls && toolCallsMap.size > 0) {
            const toolCallArray = Array.from(toolCallsMap.entries())
              .sort(([a], [b]) => a - b)
              .map(([, tc]) => ({
                id: tc.id,
                function: { name: tc.name, arguments: tc.arguments },
              }));

            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ type: 'tool_calls', tool_calls: toolCallArray })}\n\n`)
            );
          }
        } catch (err) {
          controller.error(err);
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      },
    });
  } catch {
    return new Response(
      JSON.stringify({ error: `Failed to proxy request to ${provider}` }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

async function handleAnthropicRequest(
  body: Record<string, unknown>,
  apiKey: string,
  shouldStream: boolean
) {
  const headers = getAnthropicHeaders(apiKey);
  const messages = (body.messages as Record<string, unknown>[]) || [];

  let systemContent: string | null = null;
  let userMsg: Record<string, unknown> | null = null;

  for (const msg of messages) {
    if (msg.role === 'system') {
      systemContent = (typeof msg.content === 'string' ? msg.content : '') || null;
    } else if (msg.role === 'user') {
      userMsg = msg;
    }
  }

  if (!userMsg) {
    return new Response(
      JSON.stringify({ error: 'No user message provided' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const built = buildAnthropicMessages(systemContent, userMsg);

  const payload: Record<string, unknown> = {
    model: body.model,
    messages: built.messages,
    max_tokens: (body.max_tokens as number) || 4096,
    stream: shouldStream,
  };

  if (built.system) {
    payload.system = built.system;
  }
  if (body.temperature !== undefined) {
    payload.temperature = body.temperature;
  }

  try {
    const res = await fetch(ANTHROPIC_ENDPOINT, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errorText = await res.text();
      return new Response(errorText, {
        status: res.status,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (!shouldStream) {
      const data = await res.json();
      const text = data.content
        ?.filter((b: Record<string, unknown>) => b.type === 'text')
        .map((b: Record<string, unknown>) => b.text)
        .join('') || '';
      const usage = data.usage;
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: text, role: 'assistant' } }],
          usage: usage
            ? {
                prompt_tokens: usage.input_tokens || 0,
                completion_tokens: usage.output_tokens || 0,
                total_tokens: (usage.input_tokens || 0) + (usage.output_tokens || 0),
              }
            : undefined,
        }),
        { headers: { 'Content-Type': 'application/json' } }
      );
    }

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const reader = res.body?.getReader();
        if (!reader) {
          controller.close();
          return;
        }

        const decoder = new TextDecoder();
        let buffer = '';

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const events = buffer.split('\n\n');
            buffer = events.pop() || '';

            for (const event of events) {
              if (!event.trim()) continue;
              const lines = event.split('\n');
              let eventType = '';
              let data = '';

              for (const line of lines) {
                if (line.startsWith('event: ')) {
                  eventType = line.slice(7).trim();
                } else if (line.startsWith('data: ')) {
                  data = line.slice(6).trim();
                }
              }

              const output = parseAnthropicStreamEvent(eventType, data);
              if (output) {
                controller.enqueue(encoder.encode(`data: ${output}\n\n`));
              }
            }
          }
        } catch (err) {
          controller.error(err);
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      },
    });
  } catch {
    return new Response(
      JSON.stringify({ error: 'Failed to proxy request to Anthropic' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
