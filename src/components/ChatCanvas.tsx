'use client';

import { useEffect, useRef, useCallback, useMemo, useState } from 'react';
import { useChatStore } from '@/stores/chat-store';
import { useConfigStore } from '@/stores/config-store';
import { useModelStore } from '@/stores/model-store';
import { v4 as uuidv4 } from 'uuid';
import type { ChatMessage, ToolCall, TokenUsage, ProviderType } from '@/lib/types';
import {
  extractImagesFromContent,
  getImageModelModalities,
  formatTokens,
  formatCost,
  calculateCost,
} from '@/lib/utils';
import { cn } from '@/lib/utils';
import { getProviderForModel } from '@/lib/providers/registry';

const PROVIDER_LABELS: Record<ProviderType, { label: string; classes: string }> = {
  openrouter: { label: 'OR', classes: 'bg-blue-600/20 text-blue-400 border-blue-600/30' },
  openai: { label: 'OpenAI', classes: 'bg-green-600/20 text-green-400 border-green-600/30' },
  anthropic: { label: 'Claude', classes: 'bg-orange-600/20 text-orange-400 border-orange-600/30' },
};
import MessageCard from './MessageCard';
import ChatInput from './ChatInput';
import MarkdownRenderer from './MarkdownRenderer';
import { Bot, AlertCircle, Sparkles, Search, ChevronDown } from 'lucide-react';

export default function ChatCanvas() {
  const {
    activeChatId,
    sessions,
    isLoading,
    streamingContent,
    addMessage,
    updateMessage,
    updateMessageImages,
    updateMessageTokens,
    deleteMessage,
    truncateAfter,
    renameChat,
    setLoading,
    setStreamingContent,
    appendStreamingContent,
    setChatModel,
    setChatSystemPrompt,
  } = useChatStore();
  const { apiKey, getApiKeyForModel, namingModelId, systemPrompts, mcpServers } = useConfigStore();
  const models = useModelStore((s) => s.models);
  const selectedModelId = useModelStore((s) => s.selectedModelId);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const modelDropdownRef = useRef<HTMLDivElement>(null);
  const [modelSearchOpen, setModelSearchOpen] = useState(false);
  const [modelSearchQuery, setModelSearchQuery] = useState('');

  const session = sessions.find((s) => s.id === activeChatId);
  const messages = useMemo(() => session?.messages ?? [], [session?.messages]);
  const chatSystemPromptId = session?.systemPromptId;

  const modelIdForChat = session?.modelId || selectedModelId;
  const modelProvider = useMemo<ProviderType>(() => {
    const model = models.find((m) => m.id === modelIdForChat);
    return model?.provider || getProviderForModel(modelIdForChat);
  }, [models, modelIdForChat]);
  const modelName = useMemo(() => {
    return models.find((m) => m.id === modelIdForChat)?.name || modelIdForChat.split('/').pop() || modelIdForChat;
  }, [models, modelIdForChat]);

  const filteredModels = useMemo(() => {
    if (!modelSearchQuery) return models;
    const q = modelSearchQuery.toLowerCase();
    return models.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.id.toLowerCase().includes(q)
    );
  }, [models, modelSearchQuery]);

  const chatSystemPrompt = useMemo(() => {
    if (!chatSystemPromptId) return null;
    return systemPrompts.find((p) => p.id === chatSystemPromptId) || null;
  }, [chatSystemPromptId, systemPrompts]);

  const totalTokens = useMemo(() => {
    const assistantMsgs = messages.filter((m) => m.role === 'assistant' && m.tokensUsed);
    if (assistantMsgs.length === 0) return null;
    return assistantMsgs.reduce(
      (acc, m) => ({
        prompt_tokens: acc.prompt_tokens + m.tokensUsed!.prompt_tokens,
        completion_tokens: acc.completion_tokens + m.tokensUsed!.completion_tokens,
        total_tokens: acc.total_tokens + m.tokensUsed!.total_tokens,
      }),
      { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 } as TokenUsage
    );
  }, [messages]);

  const totalCost = useMemo(() => {
    if (!totalTokens) return null;
    const model = models.find((m) => m.id === (session?.modelId || selectedModelId));
    return calculateCost(totalTokens, model?.pricing);
  }, [totalTokens, models, session?.modelId, selectedModelId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingContent]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (modelDropdownRef.current && !modelDropdownRef.current.contains(e.target as Node)) {
        setModelSearchOpen(false);
        setModelSearchQuery('');
      }
    }
    if (modelSearchOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [modelSearchOpen]);

  const buildMultimodalContent = useCallback(
    (text: string, images: string[]): (Record<string, unknown> | string)[] => {
      const content: (Record<string, unknown> | string)[] = [];
      if (text) {
        content.push({ type: 'text', text });
      }
      for (const img of images) {
        content.push({
          type: 'image_url',
          image_url: { url: `data:image/png;base64,${img}` },
        });
      }
      return content;
    },
    []
  );

  const ensureMcpConnected = useCallback(
    async (serverId: string, serverConfig: { id: string; name: string; type: string; url?: string }) => {
      const res = await fetch('/api/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'listTools', serverId }),
      });
      const data = await res.json();
      if (data.error && data.error.includes('not connected')) {
        // Auto-connect
        const connectRes = await fetch('/api/mcp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'connect', serverConfig }),
        });
        const connectData = await connectRes.json();
        if (!connectData.success || connectData.error) {
          console.warn(
            `[MCP] Failed to auto-connect ${serverConfig.name}:`,
            connectData.error || connectData
          );
          return false;
        }
        return true; // Reconnected
      }
      return !data.error;
    },
    []
  );

  const fetchMcpTools = useCallback(async () => {
    const enabledServers = mcpServers.filter((s) => s.enabled);
    if (enabledServers.length === 0) return [];

    const allTools: Record<string, unknown>[] = [];
    for (const server of enabledServers) {
      try {
        await ensureMcpConnected(server.id, server);

        const res = await fetch('/api/mcp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'listTools', serverId: server.id }),
        });
        const data = await res.json();
        const tools = data?.result?.tools || data?.tools || [];
        for (const tool of tools) {
          allTools.push({
            type: 'function',
            function: {
              name: tool.name,
              description: tool.description || '',
              parameters: tool.inputSchema || { type: 'object', properties: {} },
            },
          });
        }
      } catch (err) {
        console.warn(`[MCP] Failed to fetch tools from ${server.name}:`, err);
      }
    }
    return allTools;
  }, [mcpServers, ensureMcpConnected]);

  const executeMcpTools = useCallback(
    async (toolCalls: ToolCall[]) => {
      const results: { role: 'tool'; tool_call_id: string; content: string }[] = [];
      const enabledServers = mcpServers.filter((s) => s.enabled);

      for (const tc of toolCalls) {
        try {
          const fnName = tc.function.name;
          const fnArgs = JSON.parse(tc.function.arguments);

          for (const server of enabledServers) {
            try {
              // Auto-connect if server is not connected
              await ensureMcpConnected(server.id, server);

              const toolsRes = await fetch('/api/mcp', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  action: 'listTools',
                  serverId: server.id,
                }),
              });

              const toolsData = await toolsRes.json();
              const tools = toolsData?.result?.tools || toolsData?.tools || [];

              const matchingTool = tools.find(
                (t: { name: string }) => t.name === fnName
              );
              if (matchingTool) {
                const execRes = await fetch('/api/mcp', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    action: 'executeTool',
                    serverId: server.id,
                    toolName: fnName,
                    toolArgs: fnArgs,
                  }),
                });

                const execData = await execRes.json();
                const content =
                  execData?.result?.content?.[0]?.text ||
                  JSON.stringify(execData?.result || execData);

                results.push({
                  role: 'tool' as const,
                  tool_call_id: tc.id,
                  content,
                });
                break;
              }
            } catch {}
          }
        } catch {}
      }

      return results;
    },
    [mcpServers, ensureMcpConnected]
  );

  const streamResponse = useCallback(
    async (
      reader: ReadableStreamDefaultReader<Uint8Array>,
      assistantId: string,
      decoder: TextDecoder
    ): Promise<{ fullContent: string; toolCalls: ToolCall[] | undefined; images: string[]; usage?: TokenUsage }> => {
      let fullContent = '';
      let toolCalls: ToolCall[] | undefined;
      let usage: TokenUsage | undefined;
      let buffer = '';
      let lastMessageContent = '';
      let lastMessageImages: string[] = [];

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || !trimmed.startsWith('data: ')) continue;
          const data = trimmed.slice(6);
          if (data === '[DONE]') continue;

          try {
            const parsed = JSON.parse(data);

            if (parsed.type === 'usage') {
              usage = parsed.usage as TokenUsage;
              continue;
            }

            if (parsed.type === 'tool_calls') {
              toolCalls = parsed.tool_calls as ToolCall[];
              continue;
            }

            const delta = parsed.choices?.[0]?.delta;
            if (delta?.content) {
              fullContent += delta.content;
              appendStreamingContent(delta.content);
            }

            // Also capture non-delta message content (image models may return final content this way)
            const msgContent = parsed.choices?.[0]?.message?.content;
            if (msgContent) {
              lastMessageContent = msgContent;
            }

            // Capture dedicated images array from message (some providers use this)
            const msgImages = parsed.choices?.[0]?.message?.images;
            if (msgImages && Array.isArray(msgImages)) {
              lastMessageImages = msgImages.map(
                (img: { image_url?: { url?: string }; url?: string }) =>
                  img.image_url?.url || img.url || ''
              ).filter(Boolean);
            }
          } catch {}
        }
      }

      // Process final buffer for any remaining data
      if (buffer.trim().startsWith('data: ')) {
        const finalData = buffer.trim().slice(6);
        if (finalData !== '[DONE]') {
          try {
            const parsed = JSON.parse(finalData);

            if (parsed.type === 'usage') {
              usage = parsed.usage as TokenUsage;
            } else {
              const deltaContent = parsed.choices?.[0]?.delta?.content;
              if (deltaContent) {
                fullContent += deltaContent;
                appendStreamingContent(deltaContent);
              }
              const msgContent = parsed.choices?.[0]?.message?.content;
              if (msgContent) {
                lastMessageContent = msgContent;
              }
              const msgImages = parsed.choices?.[0]?.message?.images;
              if (msgImages && Array.isArray(msgImages)) {
                lastMessageImages = msgImages.map(
                  (img: { image_url?: { url?: string }; url?: string }) =>
                    img.image_url?.url || img.url || ''
                ).filter(Boolean);
              }
              if (parsed.usage) usage = parsed.usage;
            }
          } catch {}
        }
      }

      // Merge non-delta message content. Image models stream brief text deltas
      // then send the actual image URL in a final non-delta message.content.
      // We must not discard that image content just because we received text deltas.
      if (lastMessageContent) {
        if (!fullContent) {
          fullContent = lastMessageContent;
          appendStreamingContent(lastMessageContent);
        } else if (lastMessageContent !== fullContent) {
          fullContent = lastMessageContent;
          setStreamingContent(lastMessageContent);
        }
      }

      return { fullContent, toolCalls, images: lastMessageImages, usage };
    },
    [appendStreamingContent, setStreamingContent]
  );

  const handleSend = useCallback(
    async (
      content: string,
      images: string[],
      files: { name: string; content: string }[],
      skipUserMessage = false,
    ) => {
      if (!activeChatId) return;
      const chatApiKey = getApiKeyForModel(modelProvider);
      if (!chatApiKey) return;

      if (!skipUserMessage) {
        const userMsg: ChatMessage = {
          id: uuidv4(),
          role: 'user',
          content,
          images,
          files: files.length > 0 ? files : undefined,
          timestamp: Date.now(),
        };
        addMessage(activeChatId, userMsg);
      }
      

      const assistantId = uuidv4();
      const assistantMsg: ChatMessage = {
        id: assistantId,
        role: 'assistant',
        content: '',
        timestamp: Date.now(),
      };
      addMessage(activeChatId, assistantMsg);
      

      setLoading(true);
      setStreamingContent('');

      // Create abort controller for stopping generation
      const controller = new AbortController();
      abortControllerRef.current = controller;

      const modelForChat = models.find((m) => m.id === modelIdForChat);
      const imageModalities = getImageModelModalities(modelForChat?.architecture);

      const payloadMessages: Record<string, unknown>[] = [];
      if (chatSystemPrompt?.content) {
        payloadMessages.push({ role: 'system', content: chatSystemPrompt.content });
      }

      if (images.length > 0) {
        const multimodalContent = buildMultimodalContent(content, images);
        payloadMessages.push({ role: 'user', content: multimodalContent });
      } else if (files.length > 0) {
        let contentWithFiles = content || 'Here are the files I uploaded:';
        for (const f of files) {
          contentWithFiles += `\n\n[File: ${f.name}]\n${f.content}\n[End of File: ${f.name}]`;
        }
        payloadMessages.push({ role: 'user', content: contentWithFiles });
      } else {
        payloadMessages.push({ role: 'user', content });
      }

      const payload: Record<string, unknown> = {
        model: modelIdForChat,
        messages: payloadMessages,
        stream: true,
      };

      if (imageModalities) {
        payload.modalities = imageModalities;
      }

      const mcpTools = await fetchMcpTools();
      if (mcpTools.length > 0 && !imageModalities) {
        payload.tools = mcpTools;
      }

      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            ...payload,
            provider: modelProvider,
            apiKey: chatApiKey,
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          const err = await res.text();
          updateMessage(activeChatId, assistantId, `Error: ${err}`);
          setLoading(false);
          return;
        }

        const reader = res.body?.getReader();
        if (!reader) {
          updateMessage(activeChatId, assistantId, content);
          setLoading(false);
          return;
        }

        const decoder = new TextDecoder();
        const streamResult = await streamResponse(reader, assistantId, decoder);
        let fullContent = streamResult.fullContent;
        const { toolCalls } = streamResult;
        const streamImages = streamResult.images || [];
        let accumulatedUsage: TokenUsage | undefined = streamResult.usage;

        if (streamImages.length > 0) {
          updateMessageImages(activeChatId, assistantId, streamImages);
        }

        // Non-streaming fallback when streaming returned no content, or when
        // an image model streamed text but no image data was included.
        const hasImageData = extractImagesFromContent(fullContent).length > 0;
        const needsFallback = !fullContent || (!!imageModalities && fullContent && !hasImageData);

        if (needsFallback) {
          setStreamingContent(imageModalities ? 'Generating image...' : 'Waiting for response...');
          const fallbackPayload: Record<string, unknown> = {
            model: modelIdForChat,
            messages: payloadMessages,
            stream: false,
          };
          if (imageModalities) {
            fallbackPayload.modalities = imageModalities;
          }
          if (mcpTools.length > 0 && !imageModalities) fallbackPayload.tools = mcpTools;

          const fallbackRes = await fetch('/api/chat', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              ...fallbackPayload,
              provider: modelProvider,
              apiKey: chatApiKey,
            }),
            signal: controller.signal,
          });

          if (fallbackRes.ok) {
            const fallbackData = await fallbackRes.json();
            const fallbackContent = fallbackData.choices?.[0]?.message?.content || '';
            // Also check for dedicated images array from OpenRouter
            const fallbackImages = fallbackData.choices?.[0]?.message?.images || [];

            if (fallbackContent) {
              setStreamingContent(fallbackContent);
              fullContent = fallbackContent;
            }

            if (fallbackImages.length > 0) {
              const imageUrls = fallbackImages.map(
                (img: { image_url?: { url?: string }; url?: string }) =>
                  img.image_url?.url || img.url || ''
              ).filter(Boolean);
              if (imageUrls.length > 0) {
                updateMessageImages(activeChatId, assistantId, imageUrls);
              }
            }

            const fallbackUsage = fallbackData.usage as TokenUsage | undefined;
            if (fallbackUsage) {
              accumulatedUsage = accumulatedUsage
                ? {
                    prompt_tokens: accumulatedUsage.prompt_tokens + fallbackUsage.prompt_tokens,
                    completion_tokens: accumulatedUsage.completion_tokens + fallbackUsage.completion_tokens,
                    total_tokens: accumulatedUsage.total_tokens + fallbackUsage.total_tokens,
                  }
                : fallbackUsage;
            }
          }
        }

        // Extract images from content
        const contentImages = extractImagesFromContent(fullContent);
        if (contentImages.length > 0) {
          updateMessageImages(activeChatId, assistantId, contentImages);
        }

        // Handle tool calls — loop until no more tool calls or max iterations
        if (toolCalls && toolCalls.length > 0) {
          updateMessage(activeChatId, assistantId, fullContent || '', toolCalls);

          let currentToolCalls = toolCalls;
          let currentContent = fullContent || '';
          const followUpAssistantId = uuidv4();
          const followUpMsg: ChatMessage = {
            id: followUpAssistantId,
            role: 'assistant',
            content: '',
            timestamp: Date.now(),
          };
          addMessage(activeChatId, followUpMsg);
          let followUpUsage: TokenUsage | undefined;

          const convMessages: Record<string, unknown>[] = [];
          if (chatSystemPrompt?.content) {
            convMessages.push({ role: 'system', content: chatSystemPrompt.content });
          }
          if (images.length > 0) {
            convMessages.push({ role: 'user', content: buildMultimodalContent(content, images) });
          } else {
            convMessages.push({ role: 'user', content });
          }

          const MAX_TOOL_ROUNDS = 10;
          for (let round = 0; round < MAX_TOOL_ROUNDS && currentToolCalls.length > 0; round++) {
            const roundResults = await executeMcpTools(currentToolCalls);

            convMessages.push({
              role: 'assistant',
              content: currentContent || null,
              tool_calls: currentToolCalls.map((tc) => ({
                id: tc.id,
                type: 'function',
                function: {
                  name: tc.function.name,
                  arguments: tc.function.arguments,
                },
              })),
            });

            for (const tr of roundResults) {
              const toolMsg: ChatMessage = {
                id: uuidv4(),
                role: 'tool',
                content: tr.content,
                toolCallId: tr.tool_call_id,
                timestamp: Date.now(),
              };
              addMessage(activeChatId, toolMsg);
              convMessages.push({ role: 'tool', tool_call_id: tr.tool_call_id, content: tr.content });
            }

            const followPayload: Record<string, unknown> = {
              model: modelIdForChat,
              messages: convMessages,
              stream: true,
            };
            if (mcpTools.length > 0 && !imageModalities) followPayload.tools = mcpTools;

            const followRes = await fetch('/api/chat', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                ...followPayload,
                provider: modelProvider,
                apiKey: chatApiKey,
              }),
              signal: controller.signal,
            });

            if (!followRes.ok) break;

            const followReader = followRes.body?.getReader();
            if (!followReader) break;

            const followResult = await streamResponse(followReader, followUpAssistantId, decoder);
            currentContent = followResult.fullContent;
            currentToolCalls = followResult.toolCalls || [];
            if (followResult.usage) {
              followUpUsage = followUpUsage
                ? {
                    prompt_tokens: followUpUsage.prompt_tokens + followResult.usage.prompt_tokens,
                    completion_tokens: followUpUsage.completion_tokens + followResult.usage.completion_tokens,
                    total_tokens: followUpUsage.total_tokens + followResult.usage.total_tokens,
                  }
                : followResult.usage;
            }
          }

          updateMessage(activeChatId, followUpAssistantId, currentContent);
          if (followUpUsage) {
            updateMessageTokens(activeChatId, followUpAssistantId, followUpUsage);
          }
          updateMessage(activeChatId, assistantId, fullContent);
        } else {
          updateMessage(activeChatId, assistantId, fullContent);
        }

        if (accumulatedUsage) {
          updateMessageTokens(activeChatId, assistantId, accumulatedUsage);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          // User stopped generation — preserve whatever content was streamed so far
          const partial = useChatStore.getState().streamingContent;
          updateMessage(activeChatId, assistantId, partial || 'Generation stopped.');
        } else {
          updateMessage(
            activeChatId,
            assistantId,
            `Error: ${String(err)}`
          );
        }
      }

      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }

      // Auto-name the chat if a naming model is configured and this was the first exchange
      if (namingModelId && activeChatId) {
        const namingProvider = getProviderForModel(namingModelId);
        const namingApiKey = getApiKeyForModel(namingProvider);
        if (!namingApiKey) {
          setLoading(false);
          setStreamingContent('');
          return;
        }
        const currentSession = useChatStore.getState().sessions.find((s) => s.id === activeChatId);
        console.log('[auto-name] checking', { namingModelId, chatName: currentSession?.name, msgCount: currentSession?.messages.length });
        if (currentSession?.name === 'New Chat' && currentSession.messages.length >= 2) {
          const firstUserMsg = currentSession.messages.find((m) => m.role === 'user');
          const assistantMsgs = currentSession.messages.filter((m) => m.role === 'assistant');
          const lastAssistantMsg = assistantMsgs[assistantMsgs.length - 1];
          console.log('[auto-name] found messages', { hasUser: !!firstUserMsg, assistantContentLen: lastAssistantMsg?.content?.length });
          if (firstUserMsg && lastAssistantMsg?.content && lastAssistantMsg.content.length > 0) {
            try {
              const truncatedAssistant = lastAssistantMsg.content.substring(0, 500);
              console.log('[auto-name] sending API request...');
              const nameRes = await fetch('/api/chat', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  model: namingModelId,
                  provider: namingProvider,
                  apiKey: namingApiKey,
                  stream: false,
                  messages: [
                    {
                      role: 'system',
                      content: 'You are a title generator. Given a conversation, output ONLY a short title (max 6 words). Do not include quotes, punctuation, or any other text. Just the title.',
                    },
                    {
                      role: 'user',
                      content: `Generate a title for this conversation:\n\nUser: ${firstUserMsg.content}\nAssistant: ${truncatedAssistant}`,
                    },
                  ],
                  temperature: 0.2,
                  max_tokens: 20,
                }),
              });
              console.log('[auto-name] API response status:', nameRes.status);
              if (nameRes.ok) {
                const data = await nameRes.json();
                const rawTitle = data.choices?.[0]?.message?.content || '';
                console.log('[auto-name] raw title response:', JSON.stringify(rawTitle));
                const title = rawTitle
                  .replace(/^["'`\s]+/, '')
                  .replace(/["'`\s]+$/, '')
                  .replace(/^Title:\s*/i, '')
                  .replace(/^Here( is|'s)? (a |the )?title:\s*/i, '')
                  .replace(/[\n\r]+/g, ' ')
                  .trim();
                console.log('[auto-name] cleaned title:', JSON.stringify(title), 'length:', title.length);
                if (title && title.length > 0 && title.length < 80) {
                  renameChat(activeChatId, title);
                  console.log('[auto-name] renamed chat to:', title);
                } else {
                  console.log('[auto-name] title rejected (empty or too long)');
                }
              } else {
                console.error('[auto-name] API returned status', nameRes.status);
              }
            } catch (err) {
              console.error('[auto-name] Failed to name chat:', err);
            }
          } else {
            console.log('[auto-name] skipped: missing messages or content');
          }
        } else {
          console.log('[auto-name] skipped: not a new chat or not enough messages');
        }
      }

      setLoading(false);
      setStreamingContent('');
    },
    [
      activeChatId,
      getApiKeyForModel,
      modelProvider,
      namingModelId,
      renameChat,
      addMessage,
      updateMessage,
      updateMessageImages,
      setLoading,
      setStreamingContent,
      modelIdForChat,
      chatSystemPrompt,
      buildMultimodalContent,
      fetchMcpTools,
      executeMcpTools,
      streamResponse,
    ]
  );

  const handleStop = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  const handleEdit = useCallback(
    (messageId: string, newContent: string) => {
      if (!activeChatId) return;
      updateMessage(activeChatId, messageId, newContent);
    },
    [activeChatId, updateMessage]
  );

  const handleFork = useCallback(
    (messageId: string) => {
      if (!activeChatId) return;
      truncateAfter(activeChatId, messageId);
    },
    [activeChatId, truncateAfter]
  );

  const handleResend = useCallback(
    (messageId: string) => {
      if (!activeChatId) return;
      const msg = useChatStore
        .getState()
        .sessions.find((s) => s.id === activeChatId)
        ?.messages.find((m) => m.id === messageId);
      if (!msg || msg.role !== 'user') return;
      // Keep conversation up to but NOT including this message,
      // then resend its content as a new message
      truncateAfter(activeChatId, messageId);
      deleteMessage(activeChatId, messageId);
      handleSend(msg.content, msg.images || [], msg.files || []);
    },
    [activeChatId, truncateAfter, deleteMessage, handleSend]
  );

  const handleDelete = useCallback(
    (messageId: string) => {
      if (!activeChatId) return;
      deleteMessage(activeChatId, messageId);
    },
    [activeChatId, deleteMessage]
  );

  const handleRegenerate = useCallback(
    (messageId: string) => {
      if (!activeChatId) return;
      // Guard against stale-closure double-invocation: check zustand state
      // (which updates synchronously) rather than React's `messages` (which
      // is stale within the useCallback closure until the next render).
      const msg = useChatStore
        .getState()
        .sessions.find((s) => s.id === activeChatId)
        ?.messages.find((m) => m.id === messageId);
      if (!msg) return;

      if (msg.role === 'assistant') {
        deleteMessage(activeChatId, messageId);
        // Search stale React `messages` (still includes the deleted bot
        // msg) so we can find the preceding user message.
        const prevUserMsg = [...messages]
          .reverse()
          .find((m) => m.role === 'user' && m.timestamp < msg.timestamp);
        if (prevUserMsg) {
          // Truncate to keep history up to (and including) the preceding
          // user message.  Do NOT delete the user message — handleSend
          // with skipUserMessage=true will create only a new assistant.
          truncateAfter(activeChatId, prevUserMsg.id);
          handleSend(prevUserMsg.content, prevUserMsg.images || [], prevUserMsg.files || [], true);
        }
      } else if (msg.role === 'user') {
        truncateAfter(activeChatId, messageId);
        deleteMessage(activeChatId, messageId);
        handleSend(msg.content, msg.images || [], msg.files || []);
      }
    },
    [activeChatId, messages, truncateAfter, deleteMessage, handleSend]
  );

  if (!activeChatId) {
    return (
      <div className="flex-1 min-w-0 flex items-center justify-center bg-zinc-950">
        <div className="text-center space-y-4 animate-fade-in">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center">
            <Bot size={32} className="text-zinc-600" />
          </div>
          <div>
            <p className="text-zinc-400 text-sm font-medium">No chat selected</p>
            <p className="text-zinc-600 text-xs mt-1">
              Choose a conversation from the sidebar or create a new one
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 min-w-0 flex flex-col bg-zinc-950 overflow-x-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-zinc-800/50 bg-zinc-950/80 backdrop-blur-sm gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-zinc-200 truncate">
            {session?.name || 'Chat'}
          </h2>
          <span className="text-xs text-zinc-500 flex items-center gap-1 truncate bg-zinc-800/50 px-2 py-0.5 rounded-full">
            <Sparkles size={10} className="text-blue-400 shrink-0" />
            {modelName}
          </span>
          {totalTokens && (
            <span className="text-[10px] text-zinc-700 font-mono ml-1">
              {formatTokens(totalTokens)}
              {totalCost !== null && ` · ${formatCost(totalCost)}`}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <select
            value={chatSystemPromptId || ''}
            onChange={(e) => {
              const val = e.target.value;
              setChatSystemPrompt(activeChatId, val || null);
            }}
            className="bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-xs text-zinc-300 outline-none focus:border-blue-500 max-w-[140px] truncate"
          >
            <option value="">No system prompt</option>
            {systemPrompts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <div className="relative" ref={modelDropdownRef}>
            <button
              onClick={() => {
                setModelSearchOpen(!modelSearchOpen);
                setModelSearchQuery('');
              }}
              className="flex items-center gap-1 bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-xs text-zinc-300 hover:border-zinc-600 transition-colors max-w-[160px] truncate"
            >
              <span className="truncate">{modelName}</span>
              <ChevronDown size={10} className="text-zinc-500 shrink-0" />
            </button>
            {modelSearchOpen && (
              <div className="absolute top-full right-0 mt-1 w-64 bg-zinc-800 border border-zinc-700 rounded-lg shadow-xl z-50 max-h-72 flex flex-col">
                <div className="p-2 border-b border-zinc-700">
                  <div className="flex items-center gap-2 px-2 py-1 bg-zinc-900 rounded">
                    <Search size={12} className="text-zinc-500" />
                    <input
                      type="text"
                      value={modelSearchQuery}
                      onChange={(e) => setModelSearchQuery(e.target.value)}
                      placeholder="Search models..."
                      className="bg-transparent text-xs text-zinc-200 outline-none flex-1 placeholder:text-zinc-500"
                      autoFocus
                    />
                  </div>
                </div>
                <div className="overflow-y-auto flex-1">
                  {filteredModels.length === 0 ? (
                    <div className="p-3 text-xs text-zinc-500 text-center">No models found</div>
                  ) : (
                    filteredModels.slice(0, 100).map((m) => (
                      <button
                        key={m.id}
                        onClick={() => {
                          setChatModel(activeChatId, m.id);
                          setModelSearchOpen(false);
                          setModelSearchQuery('');
                        }}
                        className={cn(
                          'w-full text-left px-3 py-2 text-xs hover:bg-zinc-700/50 transition-colors',
                          m.id === (session?.modelId || selectedModelId) && 'bg-blue-600/20 text-blue-300'
                        )}
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="font-medium text-zinc-200 truncate">{m.name}</span>
                          {m.provider && PROVIDER_LABELS[m.provider] && (
                            <span className={`text-[10px] px-1.5 py-0.5 rounded-full border leading-none shrink-0 ${PROVIDER_LABELS[m.provider].classes}`}>
                              {PROVIDER_LABELS[m.provider].label}
                            </span>
                          )}
                        </div>
                        <div className="text-zinc-500 truncate">{m.id}</div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
        {!getApiKeyForModel(modelProvider) && (
          <div className="flex items-center gap-1.5 text-yellow-500/90 text-xs bg-yellow-500/5 border border-yellow-500/20 px-2 py-1 rounded-full">
            <AlertCircle size={11} />
            No API key for {modelProvider === 'openrouter' ? 'OpenRouter' : modelProvider === 'openai' ? 'OpenAI' : 'Anthropic'}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto">
        {messages.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center space-y-3 animate-fade-in">
              <div className="mx-auto w-12 h-12 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center">
                <Sparkles size={20} className="text-blue-500/40" />
              </div>
              <div>
                <p className="text-zinc-500 text-sm">Start a conversation</p>
                <p className="text-zinc-600 text-xs mt-1">
                  Type a message below to begin
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-zinc-800/30">
            {messages
              .filter((m) => m.role !== 'system' && m.role !== 'tool')
              .map((msg) => (
                <MessageCard
                  key={msg.id}
                  message={msg}
                  onEdit={handleEdit}
                  onFork={handleFork}
                  onResend={handleResend}
                  onDelete={handleDelete}
                  onRegenerate={handleRegenerate}
                />
              ))}
          </div>
        )}

        {isLoading && streamingContent && (
          <div className="px-4 py-5 animate-fade-in">
            <div className="flex gap-4">
              <div className="shrink-0 mt-1">
                <div className="w-7 h-7 rounded-full bg-emerald-600 flex items-center justify-center ring-2 ring-emerald-600/20">
                  <Bot size={14} className="text-white" />
                </div>
              </div>
              <div className="flex-1">
                <div className="text-xs font-semibold text-zinc-400 mb-1">
                  Assistant
                </div>
                <div className="text-sm text-zinc-200 leading-relaxed">
                  <MarkdownRenderer content={streamingContent} />
                </div>
              </div>
            </div>
          </div>
        )}

        {isLoading && !streamingContent && (
          <div className="px-4 py-5 animate-fade-in">
            <div className="flex gap-4 items-center">
              <div className="w-7 h-7 rounded-full bg-emerald-600 flex items-center justify-center ring-2 ring-emerald-600/20">
                <Bot size={14} className="text-white" />
              </div>
              <div className="flex gap-1.5">
                <span className="w-2 h-2 bg-zinc-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-2 h-2 bg-zinc-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-2 h-2 bg-zinc-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <ChatInput onSend={handleSend} isLoading={isLoading} onStop={handleStop} />
    </div>
  );
}
