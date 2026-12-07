/** Contract shared by the LLM providers: one adapter per provider, chosen by the provider:model settings. */

export type ProviderName = 'anthropic' | 'openai' | 'openrouter';

/** The values of the LLM_REASONING_EFFORT setting; each provider maps them to its own parameter. */
export type ReasoningEffort = 'high' | 'low' | 'max' | 'medium' | 'minimal' | 'none' | 'xhigh';

export interface ChatMessage {
  content: string;
  role: 'assistant' | 'user';
}

export interface ChatRequest {
  /** The history then the question, starting with a user message. */
  messages: ChatMessage[];
  /** The model id of the provider, without the provider prefix of the settings. */
  model: string;
  /** Omitted: the provider's default. */
  reasoningEffort?: ReasoningEffort;
  system: string;
  /** Opaque id of the visitor, for the abuse detection of the provider. */
  userId: string;
}

/** What the request cost, as the provider reports it at the end of the stream. */
export interface ChatUsage {
  /** In dollars, when the provider returns it (OpenRouter). */
  costUsd?: number;
  /** The prompt, history and system included, cached tokens too. */
  inputTokens: number;
  /** The answer, reasoning included. */
  outputTokens: number;
  /** The part of outputTokens spent reasoning, when the provider tells it apart (OpenAI, OpenRouter). */
  reasoningTokens?: number;
  totalTokens: number;
}

/** A piece of the answer, or the usage of the whole request, sent once at the end. */
export type ChatEvent = { text: string; type: 'text' } | { type: 'usage'; usage: ChatUsage };

export interface ChatProvider {
  streamChat: (request: ChatRequest) => AsyncGenerator<ChatEvent>;
}

export interface EmbeddingResult {
  embedding: number[];
  totalTokens: number;
}

export interface EmbeddingProvider {
  embed: (model: string, text: string) => Promise<EmbeddingResult>;
}
