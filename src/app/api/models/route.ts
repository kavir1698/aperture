import { NextRequest, NextResponse } from 'next/server';
import type { ProviderType, AIModel } from '@/lib/types';
import { fetchModelsForProvider } from '@/lib/providers/registry';

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const providersParam = params.get('providers');
  const providerKeys: Record<string, string> = {};

  if (providersParam) {
    try {
      const parsed = JSON.parse(providersParam);
      Object.assign(providerKeys, parsed);
    } catch {
      // fall through to legacy header
    }
  }

  const legacyKey = request.headers.get('x-openrouter-key');
  if (legacyKey && !providerKeys.openrouter) {
    providerKeys.openrouter = legacyKey;
  }

  if (Object.keys(providerKeys).length === 0) {
    return NextResponse.json({ error: 'No provider keys provided' }, { status: 401 });
  }

  const allModels: AIModel[] = [];
  const fetchPromises: Promise<void>[] = [];

  for (const [provider, apiKey] of Object.entries(providerKeys)) {
    if (!apiKey) continue;
    fetchPromises.push(
      fetchModelsForProvider(provider as ProviderType, apiKey)
        .then((models) => { allModels.push(...models); })
        .catch(() => {})
    );
  }

  try {
    await Promise.allSettled(fetchPromises);
    allModels.sort((a, b) => a.name.localeCompare(b.name));
    return NextResponse.json({ data: allModels });
  } catch {
    return NextResponse.json(
      { error: 'Failed to fetch models from providers' },
      { status: 500 }
    );
  }
}
