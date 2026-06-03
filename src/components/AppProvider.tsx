'use client';

import { useEffect } from 'react';
import { useModelStore } from '@/stores/model-store';
import { useConfigStore } from '@/stores/config-store';
import { useFileSync } from '@/lib/sync';

export default function AppProvider({ children }: { children: React.ReactNode }) {
  const setModels = useModelStore((s) => s.setModels);
  const setLoadingModels = useModelStore((s) => s.setLoadingModels);
  const fetchVersion = useModelStore((s) => s.fetchVersion);
  const apiKey = useConfigStore((s) => s.apiKey);

  useFileSync();

  useEffect(() => {
    if (!apiKey) return;
    setLoadingModels(true);
    fetch('/api/models', {
      headers: { 'x-openrouter-key': apiKey },
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.data) {
          setModels(data.data);
        }
      })
      .catch(() => setLoadingModels(false));
  }, [apiKey, fetchVersion, setModels, setLoadingModels]);

  return <>{children}</>;
}
