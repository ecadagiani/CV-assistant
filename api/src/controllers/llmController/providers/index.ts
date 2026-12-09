/**
 * Registry of the LLM providers. The model settings name a model as provider:model, for example
 * openai:gpt-6-luna, anthropic:claude-haiku-5-5 or openrouter:qwen/qwen3-embedding-8b.
 */
import type { ChatProvider, EmbeddingProvider, ProviderName, ReasoningEffort } from './types.ts';

import { anthropicProvider } from './anthropic/index.ts';
import { openAiProvider } from './openai/index.ts';
import { openRouterProvider } from './openrouter/index.ts';

const CHAT_PROVIDERS: Record<ProviderName, ChatProvider> = {
  anthropic: anthropicProvider,
  openai: openAiProvider,
  openrouter: openRouterProvider,
};

const EMBEDDING_PROVIDERS: Partial<Record<ProviderName, EmbeddingProvider>> = {
  openai: openAiProvider,
  openrouter: openRouterProvider,
};

const REASONING_EFFORTS: readonly ReasoningEffort[] = ['none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'];

function isProviderName(name: string): name is ProviderName {
  return Object.hasOwn(CHAT_PROVIDERS, name);
}

/**
 * Splits a provider:model id at its first colon: OpenRouter model ids may contain colons themselves.
 *
 * @example parseModelId('openrouter:openai/gpt-oss-20b:free') // { model: 'openai/gpt-oss-20b:free', provider: 'openrouter' }
 */
export function parseModelId(modelId: string): { model: string; provider: ProviderName } {
  const separator = modelId.indexOf(':');
  const provider = modelId.slice(0, separator);
  const model = modelId.slice(separator + 1);
  if (separator === -1 || !isProviderName(provider) || model === '') {
    throw new Error(
      `Invalid model "${modelId}": expected provider:model, with a provider among ${Object.keys(CHAT_PROVIDERS).join(', ')}`,
    );
  }
  return { model, provider };
}

export function getChatProvider(provider: ProviderName): ChatProvider {
  return CHAT_PROVIDERS[provider];
}

export function getEmbeddingProvider(provider: ProviderName): EmbeddingProvider {
  const embeddingProvider = EMBEDDING_PROVIDERS[provider];
  if (!embeddingProvider) {
    throw new Error(`The provider ${provider} has no embeddings: use openai or openrouter for LLM_EMBEDDING_MODEL`);
  }
  return embeddingProvider;
}

/**
 * Reads the LLM_REASONING_EFFORT setting. Empty means the provider's default; the admin stores an emptied value as 0.
 *
 * @throws {Error} When the value is not a reasoning effort.
 */
export function parseReasoningEffort(value: unknown): ReasoningEffort | undefined {
  if (value === '' || value === 0 || value === null || value === undefined) return undefined;
  const effort = REASONING_EFFORTS.find((candidate) => candidate === value);
  if (!effort) {
    throw new Error(
      `Invalid LLM_REASONING_EFFORT ${JSON.stringify(value)}: expected empty or one of ${REASONING_EFFORTS.join(', ')}`,
    );
  }
  return effort;
}
