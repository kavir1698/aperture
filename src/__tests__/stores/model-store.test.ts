import { describe, it, expect, beforeEach } from 'vitest';
import { useModelStore } from '@/stores/model-store';
import type { AIModel } from '@/lib/types';

function createModel(overrides: Partial<AIModel> = {}): AIModel {
  return {
    id: 'test/model-v1',
    name: 'Test Model',
    provider: 'openrouter',
    ...overrides,
  };
}

describe('model-store', () => {
  beforeEach(() => {
    useModelStore.setState({
      models: [],
      selectedModelId: 'deepseek/deepseek-v4-flash',
      isLoadingModels: false,
      fetchVersion: 0,
    });
  });

  describe('setModels', () => {
    it('sets the models array', () => {
      const models = [createModel(), createModel({ id: 'test/model-v2', name: 'Model 2' })];
      useModelStore.getState().setModels(models);
      expect(useModelStore.getState().models).toHaveLength(2);
      expect(useModelStore.getState().isLoadingModels).toBe(false);
    });

    it('sets isLoadingModels to false', () => {
      useModelStore.setState({ isLoadingModels: true });
      useModelStore.getState().setModels([]);
      expect(useModelStore.getState().isLoadingModels).toBe(false);
    });
  });

  describe('setSelectedModelId', () => {
    it('sets the selected model ID', () => {
      useModelStore.getState().setSelectedModelId('openai/gpt-4o');
      expect(useModelStore.getState().selectedModelId).toBe('openai/gpt-4o');
    });
  });

  describe('setLoadingModels', () => {
    it('sets the loading state', () => {
      useModelStore.getState().setLoadingModels(true);
      expect(useModelStore.getState().isLoadingModels).toBe(true);
    });
  });

  describe('getSelectedModel', () => {
    it('returns the selected model from the list', () => {
      const model = createModel();
      useModelStore.setState({ models: [model], selectedModelId: 'test/model-v1' });
      expect(useModelStore.getState().getSelectedModel()).toEqual(model);
    });

    it('returns undefined when selected model not in list', () => {
      const model = createModel();
      useModelStore.setState({ models: [model], selectedModelId: 'nonexistent/model' });
      expect(useModelStore.getState().getSelectedModel()).toBeUndefined();
    });

    it('returns undefined when models list is empty', () => {
      useModelStore.setState({ models: [], selectedModelId: 'any/model' });
      expect(useModelStore.getState().getSelectedModel()).toBeUndefined();
    });
  });

  describe('bumpFetchVersion', () => {
    it('increments fetch version', () => {
      expect(useModelStore.getState().fetchVersion).toBe(0);
      useModelStore.getState().bumpFetchVersion();
      expect(useModelStore.getState().fetchVersion).toBe(1);
      useModelStore.getState().bumpFetchVersion();
      expect(useModelStore.getState().fetchVersion).toBe(2);
    });
  });

  it('has default selected model', () => {
    expect(useModelStore.getState().selectedModelId).toBe('deepseek/deepseek-v4-flash');
  });
});
