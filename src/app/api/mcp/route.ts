import { NextRequest, NextResponse } from 'next/server';
import type { ChildProcess } from 'child_process';

interface MCPProcess {
  process?: ChildProcess;
  url?: string;
  type: 'local' | 'remote';
}

const activeProcesses = new Map<string, MCPProcess>();

async function sendMcpRequest(proc: MCPProcess, method: string, params?: unknown) {
  if (proc.type === 'remote' && proc.url) {
    const isNotification = method.startsWith('notifications/');
    const body: Record<string, unknown> = {
      jsonrpc: '2.0',
      method,
      params,
    };
    if (!isNotification) {
      body.id = Date.now();
    }
    const res = await fetch(proc.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    // Notifications expect no response; if the server returns one, handle it gracefully
    if (isNotification) {
      const text = await res.text().catch(() => '');
      return text ? JSON.parse(text) : {};
    }
    return res.json();
  }
  return { error: 'Local MCP not supported in serverless; use remote SSE endpoints' };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action, serverId, serverConfig } = body;

    switch (action) {
      case 'connect': {
        if (!serverConfig) {
          return NextResponse.json({ error: 'serverConfig required' }, { status: 400 });
        }
        const id = serverConfig.id || String(Date.now());
        const proc: MCPProcess = {
          type: serverConfig.type,
          url: serverConfig.url,
        };

        if (proc.type === 'local') {
          return NextResponse.json(
            {
              error:
                'Local stdio MCP requires Node.js server. Use remote SSE endpoints for serverless deployment.',
              hint: 'Run a local MCP-to-SSE bridge or use npx @anthropic-ai/mcp-proxy',
            },
            { status: 400 }
          );
        }

        activeProcesses.set(id, proc);

        const initResult = await sendMcpRequest(proc, 'initialize', {
          protocolVersion: '2024-11-05',
          capabilities: { tools: {} },
          clientInfo: { name: 'chatui', version: '0.1.0' },
        });

        if (initResult.error) {
          activeProcesses.delete(id);
          return NextResponse.json(
            { success: false, error: `MCP initialize failed: ${initResult.error}` },
            { status: 400 }
          );
        }

        // MCP protocol requires a notifications/initialized after initialize
        await sendMcpRequest(proc, 'notifications/initialized');

        return NextResponse.json({ success: true, id, initResult });
      }

      case 'listTools': {
        const proc = activeProcesses.get(serverId);
        if (!proc) {
          return NextResponse.json({ error: 'Server not connected' }, { status: 404 });
        }
        const result = await sendMcpRequest(proc, 'tools/list');
        return NextResponse.json(result);
      }

      case 'executeTool': {
        const proc = activeProcesses.get(serverId);
        if (!proc) {
          return NextResponse.json({ error: 'Server not connected' }, { status: 404 });
        }
        const { toolName, toolArgs } = body;
        const result = await sendMcpRequest(proc, 'tools/call', {
          name: toolName,
          arguments: toolArgs,
        });
        return NextResponse.json(result);
      }

      case 'disconnect': {
        activeProcesses.delete(serverId);
        return NextResponse.json({ success: true });
      }

      case 'list': {
        const servers = Array.from(activeProcesses.entries()).map(([id, p]) => ({
          id,
          type: p.type,
          url: p.url,
        }));
        return NextResponse.json({ servers });
      }

      default:
        return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
    }
  } catch (err) {
    return NextResponse.json(
      { error: 'MCP operation failed', details: String(err) },
      { status: 500 }
    );
  }
}
