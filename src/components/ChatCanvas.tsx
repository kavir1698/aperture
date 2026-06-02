'use client';

import { useEffect, useRef, useCallback, useMemo } from 'react';
import { useChatStore } from '@/stores/chat-store';
import { useConfigStore } from '@/stores/config-store';
import { useModelStore } from '@/stores/model-store';
import { v4 as uuidv4 } from 'uuid';
import type { ChatMessage, ToolCall } from '@/lib/types';
import {
  isImageGenerationModel as isImageModel,
  extractBase64ImagesFromContent,
} from '@/lib/utils';
import MessageCard from './MessageCard';
import ChatInput from './ChatInput';
import MarkdownRenderer from './MarkdownRenderer';
import { Bot, AlertCircle, Sparkles } from 'lucide-react';

export default function ChatCanvas() {
  const {
    activeChatId,
    sessions,
    isLoading,
    streamingContent,
    addMessage,
    updateMessage,
    updateMessageImages,
    deleteMessage,
    truncateAfter,
    setLoading,
    setStreamingContent,
    appendStreamingContent,
    setChatModel,
    setChatSystemPrompt,
  } = useChatStore();
  const { apiKey, systemPrompts, mcpServers } = useConfigStore();
  const models = useModelStore((s) => s.models);
  const selectedModelId = useModelStore((s) => s.selectedModelId);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const session = sessions.find((s) => s.id === activeChatId);
  const messages = useMemo(() => session?.messages ?? [], [session?.messages]);
  const chatSystemPromptId = session?.systemPromptId;

  const modelIdForChat = session?.modelId || selectedModelId;
  const modelName = useMemo(() => {
    return models.find((m) => m.id === modelIdForChat)?.name || modelIdForChat.split('/').pop() || modelIdForChat;
  }, [models, modelIdForChat]);

  const chatSystemPrompt = useMemo(() => {
    if (!chatSystemPromptId) return null;
    return systemPrompts.find((p) => p.id === chatSystemPromptId) || null;
  }, [chatSystemPromptId, systemPrompts]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingContent]);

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

  const fetchMcpTools = useCallback(async () => {
    const enabledServers = mcpServers.filter((s) => s.enabled);
    if (enabledServers.length === 0) return [];

    const allTools: Record<string, unknown>[] = [];
    for (const server of enabledServers) {
      try {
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
      } catch {}
    }
    return allTools;
  }, [mcpServers]);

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
    [mcpServers]
  );

  const streamResponse = useCallback(
    async (
      reader: ReadableStreamDefaultReader<Uint8Array>,
      assistantId: string,
      decoder: TextDecoder
    ): Promise<{ fullContent: string; toolCalls: ToolCall[] | undefined }> => {
      let fullContent = '';
      let toolCalls: ToolCall[] | undefined;
      let buffer = '';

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

            if (parsed.type === 'tool_calls') {
              toolCalls = parsed.tool_calls as ToolCall[];
              continue;
            }

            const delta = parsed.choices?.[0]?.delta;
            if (delta?.content) {
              fullContent += delta.content;
              appendStreamingContent(delta.content);
            }
          } catch {}
        }
      }

      // Also check final message for content (image models may put images here)
      if (!fullContent) {
        try {
          if (buffer.trim().startsWith('data: ')) {
            const finalData = buffer.trim().slice(6);
            if (finalData !== '[DONE]') {
              const parsed = JSON.parse(finalData);
              const messageContent = parsed.choices?.[0]?.message?.content;
              if (messageContent) {
                fullContent = messageContent;
                appendStreamingContent(messageContent);
              }
            }
          }
        } catch {}
      }

      return { fullContent, toolCalls };
    },
    [appendStreamingContent]
  );

  const handleSend = useCallback(
    async (
      content: string,
      images: string[],
      files: { name: string; content: string }[]
    ) => {
      if (!activeChatId || !apiKey) return;

      const userMsg: ChatMessage = {
        id: uuidv4(),
        role: 'user',
        content,
        images,
        files: files.length > 0 ? files : undefined,
        timestamp: Date.now(),
      };
      addMessage(activeChatId, userMsg);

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

      const isImageModelSelected = isImageModel(modelIdForChat);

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

      if (isImageModelSelected) {
        payload.modalities = ['image', 'text'];
      }

      const mcpTools = await fetchMcpTools();
      if (mcpTools.length > 0) {
        payload.tools = mcpTools;
      }

      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-openrouter-key': apiKey,
          },
          body: JSON.stringify(payload),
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

        // Non-streaming fallback for image models when content is empty
        if (!fullContent && isImageModelSelected) {
          setStreamingContent('Generating image...');
          const fallbackPayload: Record<string, unknown> = {
            model: modelIdForChat,
            messages: payloadMessages,
            stream: false,
            modalities: ['image', 'text'],
          };
          if (mcpTools.length > 0) fallbackPayload.tools = mcpTools;

          const fallbackRes = await fetch('/api/chat', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-openrouter-key': apiKey,
            },
            body: JSON.stringify(fallbackPayload),
          });

          if (fallbackRes.ok) {
            const fallbackData = await fallbackRes.json();
            fullContent = fallbackData.choices?.[0]?.message?.content || '';
            appendStreamingContent(fullContent);
          }
        }

        // Extract images from content
        const contentImages = extractBase64ImagesFromContent(fullContent);
        if (contentImages.length > 0) {
          updateMessageImages(activeChatId, assistantId, contentImages);
        }

        // Handle tool calls
        if (toolCalls && toolCalls.length > 0) {
          updateMessage(activeChatId, assistantId, fullContent || 'Running tools...');
          const toolResults = await executeMcpTools(toolCalls);

          if (toolResults.length > 0) {
            for (const tr of toolResults) {
              const toolMsg: ChatMessage = {
                id: uuidv4(),
                role: 'tool',
                content: tr.content,
                toolCallId: tr.tool_call_id,
                timestamp: Date.now(),
              };
              addMessage(activeChatId, toolMsg);
            }

            const followUpAssistantId = uuidv4();
            const followUpMsg: ChatMessage = {
              id: followUpAssistantId,
              role: 'assistant',
              content: '',
              timestamp: Date.now(),
            };
            addMessage(activeChatId, followUpMsg);

            const convoMessages: Record<string, unknown>[] = [];
            if (chatSystemPrompt?.content) {
              convoMessages.push({ role: 'system', content: chatSystemPrompt.content });
            }
            if (images.length > 0) {
              convoMessages.push({ role: 'user', content: buildMultimodalContent(content, images) });
            } else {
              convoMessages.push({ role: 'user', content });
            }
            convoMessages.push({
              role: 'assistant',
              content: fullContent || '',
              tool_calls: toolCalls.map((tc) => ({
                id: tc.id,
                type: 'function',
                function: {
                  name: tc.function.name,
                  arguments: tc.function.arguments,
                },
              })),
            });
            for (const tr of toolResults) {
              convoMessages.push(tr);
            }

            const followPayload: Record<string, unknown> = {
              model: modelIdForChat,
              messages: convoMessages,
              stream: true,
            };
            if (mcpTools.length > 0) followPayload.tools = mcpTools;

            const followRes = await fetch('/api/chat', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-openrouter-key': apiKey,
              },
              body: JSON.stringify(followPayload),
            });

            if (followRes.ok) {
              const followReader = followRes.body?.getReader();
              if (followReader) {
                const { fullContent: followContent } = await streamResponse(
                  followReader,
                  followUpAssistantId,
                  decoder
                );
                updateMessage(activeChatId, followUpAssistantId, followContent);
              }
            }
          }

          updateMessage(
            activeChatId,
            assistantId,
            fullContent || JSON.stringify(toolCalls)
          );
        } else {
          updateMessage(activeChatId, assistantId, fullContent);
        }
      } catch (err) {
        updateMessage(
          activeChatId,
          assistantId,
          `Error: ${String(err)}`
        );
      }

      setLoading(false);
      setStreamingContent('');
    },
    [
      activeChatId,
      apiKey,
      addMessage,
      updateMessage,
      updateMessageImages,
      setLoading,
      setStreamingContent,
      appendStreamingContent,
      modelIdForChat,
      chatSystemPrompt,
      buildMultimodalContent,
      fetchMcpTools,
      executeMcpTools,
      streamResponse,
    ]
  );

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
      truncateAfter(activeChatId, messageId);
      const msg = messages.find((m) => m.id === messageId);
      if (msg && msg.role === 'user') {
        handleSend(msg.content, msg.images || [], msg.files || []);
      }
    },
    [activeChatId, truncateAfter, messages, handleSend]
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
      const msg = messages.find((m) => m.id === messageId);
      if (!msg) return;

      if (msg.role === 'assistant') {
        deleteMessage(activeChatId, messageId);
        const prevUserMsg = [...messages]
          .reverse()
          .find((m) => m.role === 'user' && m.timestamp < msg.timestamp);
        if (prevUserMsg) {
          truncateAfter(activeChatId, prevUserMsg.id);
          handleSend(prevUserMsg.content, prevUserMsg.images || [], prevUserMsg.files || []);
        }
      } else if (msg.role === 'user') {
        truncateAfter(activeChatId, messageId);
        handleSend(msg.content, msg.images || [], msg.files || []);
      }
    },
    [activeChatId, messages, truncateAfter, deleteMessage, handleSend]
  );

  if (!activeChatId) {
    return (
      <div className="flex-1 flex items-center justify-center bg-zinc-950">
        <div className="text-center space-y-3">
          <Bot size={48} className="text-zinc-600 mx-auto" />
          <p className="text-zinc-500 text-sm">Select or create a chat to get started</p>
          <p className="text-zinc-700 text-xs">Configure your API key in the sidebar first</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-zinc-950">
      <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800 bg-zinc-950 gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <h1 className="text-sm font-medium text-zinc-300 truncate">
            {session?.name || 'Chat'}
          </h1>
          <span className="text-xs text-zinc-600 flex items-center gap-1 truncate">
            <Sparkles size={10} className="text-blue-400 shrink-0" />
            {modelName}
          </span>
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
          <select
            value={session?.modelId || selectedModelId}
            onChange={(e) => setChatModel(activeChatId, e.target.value)}
            className="bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-xs text-zinc-300 outline-none focus:border-blue-500 max-w-[160px] truncate"
          >
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
        {!apiKey && (
          <div className="flex items-center gap-1 text-yellow-500 text-xs">
            <AlertCircle size={12} />
            No API key
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto">
        {messages.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center space-y-2">
              <p className="text-zinc-500 text-sm">Start a conversation</p>
              <p className="text-zinc-700 text-xs">
                Type a message below to begin
              </p>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-zinc-800/50">
            {messages
              .filter((m) => m.role !== 'system')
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
          <div className="px-4 py-5">
            <div className="flex gap-4">
              <div className="shrink-0 mt-1">
                <div className="w-7 h-7 rounded-full bg-emerald-600 flex items-center justify-center">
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
          <div className="px-4 py-5">
            <div className="flex gap-4 items-center">
              <div className="w-7 h-7 rounded-full bg-emerald-600 flex items-center justify-center">
                <Bot size={14} className="text-white" />
              </div>
              <div className="flex gap-1">
                <span className="w-2 h-2 bg-zinc-600 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-2 h-2 bg-zinc-600 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-2 h-2 bg-zinc-600 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <ChatInput onSend={handleSend} isLoading={isLoading} />
    </div>
  );
}
