import { describe, it, expect } from 'vitest';
import {
  cn,
  isPdfFile,
  isImageGenerationModel,
  extractImagesFromContent,
  calculateCost,
  formatCost,
  formatTokens,
  getImageModelModalities,
} from '@/lib/utils';
import type { TokenUsage } from '@/lib/types';

describe('cn', () => {
  it('joins class names with spaces', () => {
    expect(cn('foo', 'bar')).toBe('foo bar');
  });

  it('filters out falsy values', () => {
    expect(cn('foo', false, undefined, null, 'bar')).toBe('foo bar');
  });

  it('returns empty string for no valid inputs', () => {
    expect(cn(false, undefined, null)).toBe('');
  });
});

describe('isPdfFile', () => {
  it('detects PDF by MIME type', () => {
    const file = new File([''], 'doc.pdf', { type: 'application/pdf' });
    expect(isPdfFile(file)).toBe(true);
  });

  it('detects PDF by extension', () => {
    const file = new File([''], 'doc.PDF', { type: '' });
    expect(isPdfFile(file)).toBe(true);
  });

  it('returns false for non-PDF files', () => {
    const file = new File([''], 'image.png', { type: 'image/png' });
    expect(isPdfFile(file)).toBe(false);
  });
});

describe('isImageGenerationModel', () => {
  it.each([
    'stabilityai/stable-diffusion-xl',
    'flux/schnell',
    'dall-e-3',
    'midjourney/6.0',
    'sd-xl-turbo',
    'playai/playground',
    'recraft-v3',
    'ideogram/2.0',
    'google/gemini-2.0-flash-preview-image-generation',
    'google/imagen-3.0',
    'diffusion-mega',
  ])('detects image model: %s', (modelId) => {
    expect(isImageGenerationModel(modelId)).toBe(true);
  });

  it.each([
    'openai/gpt-4o',
    'anthropic/claude-3.5-sonnet',
    'deepseek/deepseek-chat',
    'meta-llama/llama-3.1-70b',
  ])('returns false for text-only model: %s', (modelId) => {
    expect(isImageGenerationModel(modelId)).toBe(false);
  });
});

describe('extractImagesFromContent', () => {
  it('extracts markdown image syntax', () => {
    const content = '![alt](data:image/png;base64,abc123)';
    expect(extractImagesFromContent(content)).toEqual(['data:image/png;base64,abc123']);
  });

  it('extracts raw base64 images', () => {
    const content = 'Here is data:image/jpeg;base64,/9j/4AAQ and more text';
    expect(extractImagesFromContent(content)).toEqual(['data:image/jpeg;base64,/9j/4AAQ']);
  });

  it('extracts image URLs', () => {
    const content = 'Check https://example.com/image.png and https://cdn.org/photo.jpg';
    const result = extractImagesFromContent(content);
    expect(result).toContain('https://example.com/image.png');
    expect(result).toContain('https://cdn.org/photo.jpg');
  });

  it('returns empty array for no images', () => {
    expect(extractImagesFromContent('plain text with no images')).toEqual([]);
  });

  it('deduplicates images', () => {
    const content = 'data:image/png;base64,abc data:image/png;base64,abc';
    expect(extractImagesFromContent(content).length).toBe(1);
  });
});

describe('calculateCost', () => {
  it('calculates cost from token usage and pricing', () => {
    const usage: TokenUsage = { prompt_tokens: 1000, completion_tokens: 500, total_tokens: 1500 };
    const pricing = { prompt: '0.000002', completion: '0.000006' };
    const cost = calculateCost(usage, pricing);
    // prompt: 1000 * 0.000002 = 0.002, completion: 500 * 0.000006 = 0.003
    expect(cost).toBe(0.005);
  });

  it('returns null when pricing is undefined', () => {
    const usage: TokenUsage = { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150 };
    expect(calculateCost(usage, undefined)).toBeNull();
  });

  it('handles zero tokens', () => {
    const usage: TokenUsage = { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 };
    const pricing = { prompt: '0.01', completion: '0.03' };
    expect(calculateCost(usage, pricing)).toBe(0);
  });
});

describe('formatCost', () => {
  it('formats cost >= 0.01 to 2 decimal places', () => {
    expect(formatCost(0.01)).toBe('$0.01');
    expect(formatCost(1.5)).toBe('$1.50');
  });

  it('formats cost >= 0.0001 to 4 decimal places', () => {
    expect(formatCost(0.001)).toBe('$0.0010');
    expect(formatCost(0.0099)).toBe('$0.0099');
  });

  it('formats very small costs in exponential notation', () => {
    expect(formatCost(0.00001)).toContain('e');
  });
});

describe('formatTokens', () => {
  it('formats token usage with total only when prompt = total', () => {
    const usage: TokenUsage = { prompt_tokens: 500, completion_tokens: 0, total_tokens: 500 };
    const result = formatTokens(usage);
    expect(result).toContain('500');
    expect(result).not.toContain('in');
    expect(result).not.toContain('out');
  });

  it('formats token usage with breakdown when prompt ≠ total', () => {
    const usage: TokenUsage = { prompt_tokens: 300, completion_tokens: 200, total_tokens: 500 };
    const result = formatTokens(usage);
    expect(result).toContain('300');
    expect(result).toContain('200');
    expect(result).toContain('in');
    expect(result).toContain('out');
  });
});

describe('getImageModelModalities', () => {
  it('returns image+text modalities when both are available', () => {
    const arch = { output_modalities: ['text', 'image'] };
    expect(getImageModelModalities(arch)).toEqual(['image', 'text']);
  });

  it('returns image-only modalities when only image available', () => {
    const arch = { output_modalities: ['image'] };
    expect(getImageModelModalities(arch)).toEqual(['image']);
  });

  it('returns null when no output_modalities', () => {
    expect(getImageModelModalities({})).toBeNull();
    expect(getImageModelModalities({ output_modalities: [] })).toBeNull();
  });

  it('returns null when output_modalities is undefined', () => {
    expect(getImageModelModalities(undefined)).toBeNull();
  });

  it('returns null when no image modality', () => {
    const arch = { output_modalities: ['text'] };
    expect(getImageModelModalities(arch)).toBeNull();
  });
});
