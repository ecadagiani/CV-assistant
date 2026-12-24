import { describe, expect, it } from 'vitest';

import { anthropicProvider } from './anthropic.ts';
import { getChatProvider, getEmbeddingProvider, parseModelId, parseReasoningEffort } from './index.ts';
import { openAiProvider } from './openai.ts';
import { openRouterProvider } from './openrouter/index.ts';

describe('parseModelId', () => {
  it.each([
    ['openai:gpt-test', { model: 'gpt-test', provider: 'openai' }],
    ['openrouter:openai/gpt-oss-20b:free', { model: 'openai/gpt-oss-20b:free', provider: 'openrouter' }],
  ])('should split %s at its first colon', (modelId, expected) => {
    expect(parseModelId(modelId)).toStrictEqual(expected);
  });

  it.each(['gpt-test', 'mistral:large', 'anthropic:', 'toString:model'])('should refuse %s', (modelId) => {
    expect(() => parseModelId(modelId)).toThrow(
      `Invalid model "${modelId}": expected provider:model, with a provider among anthropic, openai, openrouter`,
    );
  });
});

describe('getChatProvider', () => {
  it.each([
    ['anthropic', anthropicProvider],
    ['openai', openAiProvider],
    ['openrouter', openRouterProvider],
  ] as const)('should give the adapter of %s', (name, provider) => {
    expect(getChatProvider(name)).toBe(provider);
  });
});

describe('getEmbeddingProvider', () => {
  it.each([
    ['openai', openAiProvider],
    ['openrouter', openRouterProvider],
  ] as const)('should give the adapter of %s', (name, provider) => {
    expect(getEmbeddingProvider(name)).toBe(provider);
  });

  it('should refuse Anthropic, which has no embeddings', () => {
    expect(() => getEmbeddingProvider('anthropic')).toThrow('The provider anthropic has no embeddings');
  });
});

describe('parseReasoningEffort', () => {
  it.each(['', 0, null, undefined])('should leave the effort to the provider when the setting is %j', (value) => {
    expect(parseReasoningEffort(value)).toBeUndefined();
  });

  it('should give an effort that the providers know', () => {
    expect(parseReasoningEffort('low')).toBe('low');
  });

  it('should refuse any other value', () => {
    expect(() => parseReasoningEffort('fast')).toThrow('Invalid LLM_REASONING_EFFORT "fast"');
  });
});
