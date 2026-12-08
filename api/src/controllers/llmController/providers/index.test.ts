/** The registry of the providers and the parsing of the LLM settings. */
import { describe, expect, it } from 'vitest';

import { anthropicProvider } from './anthropic/index.ts';
import { getChatProvider, getEmbeddingProvider, parseModelId, parseReasoningEffort } from './index.ts';
import { openAiProvider } from './openai/index.ts';
import { openRouterProvider } from './openrouter/index.ts';

describe('parseModelId', () => {
  it('splits the provider from the model at the first colon', () => {
    expect(parseModelId('openai:gpt-test')).toStrictEqual({ model: 'gpt-test', provider: 'openai' });
    expect(parseModelId('openrouter:openai/gpt-oss-20b:free')).toStrictEqual({
      model: 'openai/gpt-oss-20b:free',
      provider: 'openrouter',
    });
  });

  it.each(['gpt-test', 'mistral:large', 'anthropic:', 'toString:model'])('throws on %s', (modelId) => {
    expect(() => parseModelId(modelId)).toThrow(`Invalid model "${modelId}": expected provider:model`);
  });
});

describe('providers', () => {
  it('gives the chat adapter of each provider', () => {
    expect(getChatProvider('anthropic')).toBe(anthropicProvider);
    expect(getChatProvider('openai')).toBe(openAiProvider);
    expect(getChatProvider('openrouter')).toBe(openRouterProvider);
  });

  it('gives the embeddings of OpenAI and OpenRouter, and refuses Anthropic', () => {
    expect(getEmbeddingProvider('openai')).toBe(openAiProvider);
    expect(getEmbeddingProvider('openrouter')).toBe(openRouterProvider);
    expect(() => getEmbeddingProvider('anthropic')).toThrow('The provider anthropic has no embeddings');
  });
});

describe('parseReasoningEffort', () => {
  it.each(['', 0, null, undefined])('reads %j as the default of the provider', (value) => {
    expect(parseReasoningEffort(value)).toBeUndefined();
  });

  it('keeps a known effort', () => {
    expect(parseReasoningEffort('low')).toBe('low');
  });

  it('throws on an unknown effort', () => {
    expect(() => parseReasoningEffort('fast')).toThrow('Invalid LLM_REASONING_EFFORT "fast"');
  });
});
