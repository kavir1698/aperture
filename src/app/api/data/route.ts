import { NextResponse } from 'next/server';
import { loadData, saveData, moveToPath } from '@/lib/storage';
import type { PersistedData } from '@/lib/storage';

export async function GET() {
  const { data, filePath } = loadData();
  return NextResponse.json({ data, filePath });
}

export async function PUT(request: Request) {
  const body = await request.json() as PersistedData & { newPath?: string };
  const { newPath, ...data } = body;

  if (newPath && typeof newPath === 'string' && newPath !== data.config?.configFilePath) {
    const filePath = moveToPath(data as PersistedData, newPath);
    return NextResponse.json({ ok: true, filePath });
  }

  const filePath = saveData(data as PersistedData);
  return NextResponse.json({ ok: true, filePath });
}
