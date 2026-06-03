import { NextRequest, NextResponse } from 'next/server';
import { spawn, ChildProcess } from 'child_process';

interface MCPProcess {
  process?: ChildProcess;
  url?: string;
  type: 'local' | 'remote';
  endpoint?: string;
  pendingRequests: Map<number, { resolve: (value: unknown) => void; reject: (err: Error) => void }>;
  buffer: string;
  nextId: number;
}

const activeProcesses = new Map<string, MCPProcess>();

function spawnLocalProcess(command: string): ChildProcess {
  const args = command.split(' ').filter(Boolean);
  const cmd = args[0];
  const cmdArgs = args.slice(1);

  const child = spawn(cmd, cmdArgs, {
    stdio: ['pipe', 'pipe', 'pipe'],
    env: { ...process.env },
    shell: process.platform === 'win32',
  });

  child.stderr?.on('data', (data: Buffer) => {
    console.log(`[MCP:${child.pid}] stderr:`, data.toString());
  });

  child.on('exit', (code, signal) => {
    console.log(`[MCP:${child.pid}] exited with code=${code} signal=${signal}`);
  });

  child.on('error', (err) => {
    console.error(`[MCP:${child.pid}] spawn error:`, err);
  });

  return child;
}

function setupProcessReader(proc: MCPProcess, child: ChildProcess) {
  const stdout = child.stdout;
  if (!stdout) return;

  let buf = '';
  stdout.on('data', (chunk: Buffer) => {
    buf += chunk.toString();
    const lines = buf.split('\n');
    buf = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      try {
        const parsed = JSON.parse(trimmed);
        if (parsed.id !== undefined && parsed.id !== null) {
          const pending = proc.pendingRequests.get(parsed.id);
          if (pending) {
            proc.pendingRequests.delete(parsed.id);
            if (parsed.error) {
              pending.reject(new Error(parsed.error.message || JSON.stringify(parsed.error)));
            } else {
              pending.resolve(parsed);
            }
          }
        }
      } catch {
        // skip unparseable lines
      }
    }
  });
}

function sendLocalRequest(proc: MCPProcess, method: string, params?: unknown): Promise<unknown> {
  if (!proc.process || !proc.process.stdin) {
    return Promise.reject(new Error('Process not available'));
  }

  const isNotification = method.startsWith('notifications/');
  const payload: Record<string, unknown> = {
    jsonrpc: '2.0',
    method,
  };
  if (params !== undefined) payload.params = params;
  if (!isNotification) {
    payload.id = proc.nextId++;
  }

  const msg = JSON.stringify(payload) + '\n';
  proc.process.stdin.write(msg);

  if (isNotification) return Promise.resolve({});

  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      proc.pendingRequests.delete(payload.id as number);
      reject(new Error(`MCP request timed out: ${method}`));
    }, 30000);

    proc.pendingRequests.set(payload.id as number, {
      resolve: (value) => {
        clearTimeout(timeout);
        resolve(value);
      },
      reject: (err) => {
        clearTimeout(timeout);
        reject(err);
      },
    });
  });
}

async function sendMcpRequest(proc: MCPProcess, method: string, params?: unknown) {
  if (proc.type === 'local' && proc.process) {
    return sendLocalRequest(proc, method, params);
  }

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
    if (isNotification) {
      const text = await res.text().catch(() => '');
      return text ? JSON.parse(text) : {};
    }
    return res.json();
  }

  return { error: 'No active process or endpoint' };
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

        if (serverConfig.type === 'local') {
          const command = serverConfig.command;
          if (!command) {
            return NextResponse.json(
              { error: 'Local MCP server requires a command' },
              { status: 400 }
            );
          }

          try {
            const child = spawnLocalProcess(command);
            const proc: MCPProcess = {
              process: child,
              type: 'local',
              pendingRequests: new Map(),
              buffer: '',
              nextId: 1,
            };
            setupProcessReader(proc, child);
            activeProcesses.set(id, proc);

            const initResult = await sendLocalRequest(proc, 'initialize', {
              protocolVersion: '2024-11-05',
              capabilities: { tools: {} },
              clientInfo: { name: 'aperture', version: '0.1.0' },
            });

            if (initResult && typeof initResult === 'object' && 'error' in initResult) {
              child.kill();
              activeProcesses.delete(id);
              return NextResponse.json(
                { success: false, error: `MCP initialize failed: ${(initResult as Record<string, unknown>).error}` },
                { status: 400 }
              );
            }

            await sendLocalRequest(proc, 'notifications/initialized');
            return NextResponse.json({ success: true, id, initResult });
          } catch (err) {
            return NextResponse.json(
              { success: false, error: `Failed to launch MCP server: ${String(err)}` },
              { status: 400 }
            );
          }
        }

        if (serverConfig.type === 'remote') {
          const proc: MCPProcess = {
            type: 'remote',
            url: serverConfig.url,
            pendingRequests: new Map(),
            buffer: '',
            nextId: 1,
          };

          activeProcesses.set(id, proc);

          const initResult = await sendMcpRequest(proc, 'initialize', {
            protocolVersion: '2024-11-05',
            capabilities: { tools: {} },
            clientInfo: { name: 'aperture', version: '0.1.0' },
          });

          if (initResult && typeof initResult === 'object' && 'error' in initResult) {
            activeProcesses.delete(id);
            return NextResponse.json(
              { success: false, error: `MCP initialize failed: ${(initResult as Record<string, unknown>).error}` },
              { status: 400 }
            );
          }

          await sendMcpRequest(proc, 'notifications/initialized');
          return NextResponse.json({ success: true, id, initResult });
        }

        return NextResponse.json({ error: 'Unknown server type' }, { status: 400 });
      }

      case 'listTools': {
        const proc = activeProcesses.get(serverId);
        if (!proc) {
          return NextResponse.json({ error: 'not connected' }, { status: 404 });
        }
        try {
          const result = await sendMcpRequest(proc, 'tools/list');
          return NextResponse.json(result);
        } catch (err) {
          return NextResponse.json({ error: `Failed to list tools: ${String(err)}` }, { status: 500 });
        }
      }

      case 'executeTool': {
        const proc = activeProcesses.get(serverId);
        if (!proc) {
          return NextResponse.json({ error: 'not connected' }, { status: 404 });
        }
        const { toolName, toolArgs } = body;
        try {
          const result = await sendMcpRequest(proc, 'tools/call', {
            name: toolName,
            arguments: toolArgs,
          });
          return NextResponse.json(result);
        } catch (err) {
          return NextResponse.json({ error: `Failed to execute tool: ${String(err)}` }, { status: 500 });
        }
      }

      case 'disconnect': {
        const proc = activeProcesses.get(serverId);
        if (proc) {
          if (proc.type === 'local' && proc.process) {
            proc.process.kill();
          }
          activeProcesses.delete(serverId);
        }
        return NextResponse.json({ success: true });
      }

      case 'list': {
        const servers = Array.from(activeProcesses.entries()).map(([serverId, p]) => ({
          id: serverId,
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
