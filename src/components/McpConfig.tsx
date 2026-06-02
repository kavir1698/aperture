'use client';

import { useState } from 'react';
import { Wrench, Plus, Trash2, Power, PowerOff, Globe, Terminal } from 'lucide-react';
import { useConfigStore } from '@/stores/config-store';
import type { MCPServerConfig } from '@/lib/types';
import { v4 as uuidv4 } from 'uuid';

export default function McpConfig() {
  const { mcpServers, addMcpServer, removeMcpServer, toggleMcpServer } = useConfigStore();
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState<{
    type: 'local' | 'remote';
    name: string;
    command: string;
    url: string;
  }>({ type: 'remote', name: '', command: '', url: '' });

  const handleAdd = () => {
    if (!form.name.trim()) return;
    const server: MCPServerConfig = {
      id: uuidv4(),
      name: form.name.trim(),
      type: form.type,
      enabled: true,
    };
    if (form.type === 'local') {
      server.command = form.command;
    } else {
      server.url = form.url;
    }
    addMcpServer(server);
    setForm({ type: 'remote', name: '', command: '', url: '' });
    setShowAdd(false);
  };

  const [connecting, setConnecting] = useState<Record<string, boolean>>({});

  const handleConnect = async (server: MCPServerConfig) => {
    setConnecting((p) => ({ ...p, [server.id]: true }));
    try {
      await fetch('/api/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'connect', serverConfig: server }),
      });
    } catch {}
    setConnecting((p) => ({ ...p, [server.id]: false }));
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-medium text-zinc-400 uppercase tracking-wider">
          <Wrench size={14} />
          MCP Servers
        </div>
        <button
          onClick={() => setShowAdd(!showAdd)}
          className="p-1 hover:bg-zinc-700 rounded text-zinc-400 hover:text-zinc-200 transition-colors"
        >
          <Plus size={16} />
        </button>
      </div>

      {showAdd && (
        <div className="space-y-2 p-3 bg-zinc-900 rounded-lg border border-zinc-700">
          <div className="flex gap-2">
            <button
              onClick={() => setForm((f) => ({ ...f, type: 'remote' }))}
              className={`flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded text-xs ${
                form.type === 'remote'
                  ? 'bg-blue-600/20 text-blue-300 border border-blue-500/50'
                  : 'bg-zinc-800 text-zinc-500 border border-zinc-700'
              }`}
            >
              <Globe size={12} />
              Remote
            </button>
            <button
              onClick={() => setForm((f) => ({ ...f, type: 'local' }))}
              className={`flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded text-xs ${
                form.type === 'local'
                  ? 'bg-blue-600/20 text-blue-300 border border-blue-500/50'
                  : 'bg-zinc-800 text-zinc-500 border border-zinc-700'
              }`}
            >
              <Terminal size={12} />
              Local
            </button>
          </div>
          <input
            type="text"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="Server name..."
            className="w-full bg-zinc-800 border border-zinc-700 rounded px-2 py-1.5 text-sm text-zinc-200 outline-none focus:border-blue-500"
          />
          {form.type === 'local' ? (
            <input
              type="text"
              value={form.command}
              onChange={(e) => setForm((f) => ({ ...f, command: e.target.value }))}
              placeholder="npx -y @modelcontextprotocol/server-memory"
              className="w-full bg-zinc-800 border border-zinc-700 rounded px-2 py-1.5 text-sm text-zinc-200 outline-none focus:border-blue-500 font-mono"
            />
          ) : (
            <input
              type="text"
              value={form.url}
              onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))}
              placeholder="https://mcp-server.example.com/sse"
              className="w-full bg-zinc-800 border border-zinc-700 rounded px-2 py-1.5 text-sm text-zinc-200 outline-none focus:border-blue-500"
            />
          )}
          <div className="flex gap-2">
            <button
              onClick={handleAdd}
              className="px-3 py-1 bg-blue-600 hover:bg-blue-700 rounded text-xs text-white"
            >
              Add Server
            </button>
            <button
              onClick={() => setShowAdd(false)}
              className="px-3 py-1 bg-zinc-700 hover:bg-zinc-600 rounded text-xs text-zinc-300"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {mcpServers.map((server) => (
        <div
          key={server.id}
          className={`p-2 rounded-lg border ${
            server.enabled ? 'border-green-800 bg-green-900/10' : 'border-zinc-700 bg-zinc-900'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 min-w-0">
              {server.type === 'remote' ? (
                <Globe size={12} className="text-zinc-500 shrink-0" />
              ) : (
                <Terminal size={12} className="text-zinc-500 shrink-0" />
              )}
              <span className="text-sm text-zinc-300 truncate">{server.name}</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => handleConnect(server)}
                disabled={connecting[server.id]}
                className="p-1 hover:bg-zinc-700 rounded text-xs text-zinc-500 hover:text-zinc-300"
                title="Connect"
              >
                {connecting[server.id] ? '...' : '↻'}
              </button>
              <button
                onClick={() => toggleMcpServer(server.id)}
                className="p-1 hover:bg-zinc-700 rounded text-zinc-500 hover:text-zinc-300"
              >
                {server.enabled ? <PowerOff size={12} /> : <Power size={12} />}
              </button>
              <button
                onClick={() => removeMcpServer(server.id)}
                className="p-1 hover:bg-zinc-700 rounded text-zinc-500 hover:text-red-400"
              >
                <Trash2 size={12} />
              </button>
            </div>
          </div>
        </div>
      ))}

      {mcpServers.length === 0 && (
        <p className="text-xs text-zinc-600 text-center py-2">
          No MCP servers configured
        </p>
      )}
    </div>
  );
}
