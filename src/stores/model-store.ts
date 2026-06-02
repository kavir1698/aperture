import { create } from 'zustand';
import type { OpenRouterModel } from '@/lib/types';

interface ModelState {
  models: OpenRouterModel[];
  selectedModelId: string;
  isLoadingModels: boolean;
  setModels: (models: OpenRouterModel[]) => void;
  setSelectedModelId: (id: string) => void;
  setLoadingModels: (loading: boolean) => void;
  getSelectedModel: () => OpenRouterModel | undefined;
}

export const useModelStore = create<ModelState>()((set, get) => ({
  models: [],
  selectedModelId: 'meta-llama/llama-3.3-70b-instruct',
  isLoadingModels: false,
  setModels: (models) => set({ models, isLoadingModels: false }),
  setSelectedModelId: (selectedModelId) => set({ selectedModelId }),
  setLoadingModels: (loading) => set({ isLoadingModels: loading }),
  getSelectedModel: () => {
    const state = get();
    return state.models.find((m) => m.id === state.selectedModelId);
  },
}));
