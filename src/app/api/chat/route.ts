import { NextRequest } from 'next/server';

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

export async function POST(request: NextRequest) {
  const body = await request.json();
  const apiKey = request.headers.get('x-openrouter-key') || body.apiKey;
  const {
    model,
    messages,
    modalities,
    tools,
    temperature,
    max_tokens,
    stream: requestStream,
  } = body;

  const shouldStream = requestStream !== false;

  if (!apiKey) {
    return new Response(JSON.stringify({ error: 'API key required' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const payload: Record<string, unknown> = {
    model,
    messages,
    stream: shouldStream,
  };

  if (modalities) payload.modalities = modalities;
  if (tools?.length) payload.tools = tools;
  if (temperature !== undefined) payload.temperature = temperature;
  if (max_tokens !== undefined) payload.max_tokens = max_tokens;

  try {
    const res = await fetch(OPENROUTER_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'HTTP-Referer': request.headers.get('referer') || 'http://localhost:3000',
        'X-Title': 'Aperture',
      },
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

    // Forward a usage event at the end of the stream so the client can capture token counts.
    // OpenRouter includes usage in the final chunk before [DONE] during streaming.
    // We intercept it here and send it as a typed event for reliable client extraction.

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

          // Flush any remaining usage captured from final buffer line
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

            const toolCallMessage = {
              type: 'tool_calls',
              tool_calls: toolCallArray,
            };
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify(toolCallMessage)}\n\n`)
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
      JSON.stringify({ error: 'Failed to proxy request to OpenRouter' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
