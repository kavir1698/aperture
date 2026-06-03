'use client';

import { useEffect } from 'react';
import { useModelStore } from '@/stores/model-store';
import { useConfigStore } from '@/stores/config-store';
import { useFileSync } from '@/lib/sync';
import type { ProviderType } from '@/lib/types';

export default function AppProvider({ children }: { children: React.ReactNode }) {
  const setModels = useModelStore((s) => s.setModels);
  const setLoadingModels = useModelStore((s) => s.setLoadingModels);
  const fetchVersion = useModelStore((s) => s.fetchVersion);
  const apiKeys = useConfigStore((s) => s.apiKeys);

  useFileSync();

  useEffect(() => {
    const activeKeys: Partial<Record<ProviderType, string>> = {};
    for (const [provider, key] of Object.entries(apiKeys)) {
      if (key) activeKeys[provider as ProviderType] = key;
    }
    if (Object.keys(activeKeys).length === 0) return;

    setLoadingModels(true);

    const params = new URLSearchParams({
      providers: JSON.stringify(activeKeys),
    });

    fetch(`/api/models?${params.toString()}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.data) {
          setModels(data.data);
        }
      })
      .catch(() => setLoadingModels(false));
  }, [apiKeys, fetchVersion, setModels, setLoadingModels]);

  return <>{children}</>;
}
