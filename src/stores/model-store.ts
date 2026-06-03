import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { OpenRouterModel } from '@/lib/types';

interface ModelState {
  models: OpenRouterModel[];
  selectedModelId: string;
  isLoadingModels: boolean;
  fetchVersion: number;
  setModels: (models: OpenRouterModel[]) => void;
  setSelectedModelId: (id: string) => void;
  setLoadingModels: (loading: boolean) => void;
  getSelectedModel: () => OpenRouterModel | undefined;
  bumpFetchVersion: () => void;
}

export const useModelStore = create<ModelState>()(
  persist(
    (set, get) => ({
      models: [],
      selectedModelId: 'deepseek/deepseek-v4-flash',
      isLoadingModels: false,
      fetchVersion: 0,
      setModels: (models) => set({ models, isLoadingModels: false }),
      setSelectedModelId: (selectedModelId) => set({ selectedModelId }),
      setLoadingModels: (loading) => set({ isLoadingModels: loading }),
      getSelectedModel: () => {
        const state = get();
        return state.models.find((m) => m.id === state.selectedModelId);
      },
      bumpFetchVersion: () => set((s) => ({ fetchVersion: s.fetchVersion + 1 })),
    }),
    {
      name: 'aperture-model',
      partialize: (state) => ({
        selectedModelId: state.selectedModelId,
      }),
    }
  )
);
