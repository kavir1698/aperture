'use client';

import { useEffect, useRef, useCallback, useMemo } from 'react';
import { useChatStore } from '@/stores/chat-store';
import { useConfigStore } from '@/stores/config-store';
import { useModelStore } from '@/stores/model-store';
import { v4 as uuidv4 } from 'uuid';
import type { ChatMessage, ToolCall } from '@/lib/types';
import { isImageGenerationModel as isImageModel } from '@/lib/utils';
import MessageCard from './MessageCard';
import ChatInput from './ChatInput';
import MarkdownRenderer from './MarkdownRenderer';
import { Bot, AlertCircle } from 'lucide-react';

export default function ChatCanvas() {
  const {
    activeChatId,
    sessions,
    isLoading,
    streamingContent,
    addMessage,
    updateMessage,
    truncateAfter,
    setLoading,
    setStreamingContent,
    appendStreamingContent,
  } = useChatStore();
  const { apiKey, systemPrompts, activeSystemPromptId, mcpServers } = useConfigStore();
  const selectedModelId = useModelStore((s) => s.selectedModelId);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const session = sessions.find((s) => s.id === activeChatId);
  const messages = useMemo(() => session?.messages ?? [], [session?.messages]);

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

      const isImageModelSelected = isImageModel(
        session?.modelId || selectedModelId
      );

      const payloadMessages: Record<string, unknown>[] = [];
      const activePrompt = systemPrompts.find((p) => p.id === activeSystemPromptId);
      if (activePrompt?.content) {
        payloadMessages.push({ role: 'system', content: activePrompt.content });
      }

      // Build user message with multimodal content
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
        model: session?.modelId || selectedModelId,
        messages: payloadMessages,
        stream: true,
      };

      if (isImageModelSelected) {
        payload.modalities = ['image', 'text'];
      }

      try {
        let fullContent = '';
        let toolCalls: ToolCall[] | undefined;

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

        // Handle tool calls if any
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

            // Continue conversation with tool results
            const followUpAssistantId = uuidv4();
            const followUpMsg: ChatMessage = {
              id: followUpAssistantId,
              role: 'assistant',
              content: '',
              timestamp: Date.now(),
            };
            addMessage(activeChatId, followUpMsg);

            // Build continuation payload
            const convoMessages: Record<string, unknown>[] = [];
            if (activePrompt?.content) {
              convoMessages.push({ role: 'system', content: activePrompt.content });
            }
            convoMessages.push({ role: 'user', content });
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

            const followRes = await fetch('/api/chat', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-openrouter-key': apiKey,
              },
              body: JSON.stringify({
                model: session?.modelId || selectedModelId,
                messages: convoMessages,
                stream: true,
              }),
            });

            if (followRes.ok) {
              const followReader = followRes.body?.getReader();
              if (followReader) {
                let followContent = '';
                let followBuffer = '';
                while (true) {
                  const { done, value } = await followReader.read();
                  if (done) break;
                  followBuffer += decoder.decode(value, { stream: true });
                  const fls = followBuffer.split('\n');
                  followBuffer = fls.pop() || '';
                  for (const fl of fls) {
                    const t = fl.trim();
                    if (!t || !t.startsWith('data: ')) continue;
                    const d = t.slice(6);
                    if (d === '[DONE]') continue;
                    try {
                      const p = JSON.parse(d);
                      const delta = p.choices?.[0]?.delta;
                      if (delta?.content) {
                        followContent += delta.content;
                        appendStreamingContent(delta.content);
                      }
                    } catch {}
                  }
                }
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
      setLoading,
      setStreamingContent,
      appendStreamingContent,
      session,
      selectedModelId,
      systemPrompts,
      activeSystemPromptId,
      buildMultimodalContent,
      executeMcpTools,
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
      <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800 bg-zinc-950">
        <h1 className="text-sm font-medium text-zinc-300 truncate">
          {session?.name || 'Chat'}
        </h1>
        {!apiKey && (
          <div className="flex items-center gap-1 text-yellow-500 text-xs">
            <AlertCircle size={12} />
            API key not configured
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
