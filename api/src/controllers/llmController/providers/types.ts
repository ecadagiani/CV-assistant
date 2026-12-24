/** Contract shared by the LLM providers: one adapter per provider, chosen by the provider:model settings. */

export type ProviderName = 'anthropic' | 'openai' | 'openrouter';

/** The values of the LLM_REASONING_EFFORT setting. */
export type ReasoningEffort = 'high' | 'low' | 'max' | 'medium' | 'minimal' | 'none' | 'xhigh';

export type PromptMessage = {
  content: string;
  role: 'assistant' | 'user';
};

/** A tool as the model sees it. */
export type ToolDefinition = {
  description: string;
  /** A JSON Schema. */
  inputSchema: Record<string, unknown>;
  name: string;
};

/** A tool that the model asks to run. */
export type ToolCall = {
  /** Given by the provider: the result names it. */
  id: string;
  /** Written by the model and checked by nothing yet. Undefined when it is not valid JSON. */
  input: unknown;
  name: string;
};

/** One turn of the model that called tools, and what it gets back. */
export type ToolRound = {
  /** One for each call: the providers refuse a call left without a result. */
  results: { callId: string; text: string }[];
  /** The turn as its provider sent it, reasoning included. Only the adapter that produced it reads it. */
  turn: unknown;
  /** The `withheldTools` of the request that gave this turn. */
  withheldTools?: string[];
};

export type ChatRequest = {
  /** The history, then the question. */
  messages: PromptMessage[];
  /** The id that the provider knows, without the prefix of the settings. */
  model: string;
  /** Omitted: the provider's default. */
  reasoningEffort?: ReasoningEffort;
  /** What followed the question so far, oldest first: the model goes on from there. */
  rounds?: ToolRound[];
  system: string;
  /** The same in every request of an answer: Anthropic refuses the reasoning of a round whose tools have changed. */
  tools?: ToolDefinition[];
  /** For the abuse detection of the provider. */
  userId: string;
  /** The names of the tools that the model may not call in this request. */
  withheldTools?: string[];
};

/** What a request cost, as the provider reports it at the end of the stream. */
export type ChatUsage = {
  /** In dollars, only from OpenRouter. */
  costUsd?: number;
  /** The whole prompt, cached tokens included. */
  inputTokens: number;
  /** The answer, reasoning included. */
  outputTokens: number;
  /** The part of `outputTokens` spent reasoning, unknown with Anthropic. */
  reasoningTokens?: number;
  totalTokens: number;
};

export type TextEvent = { text: string; type: 'text' };
export type UsageEvent = { type: 'usage'; usage: ChatUsage };
/** Every call of the turn, with the turn to give back in the next request (see `ToolRound`). */
export type ToolCallsEvent = { calls: ToolCall[]; turn: unknown; type: 'toolCalls' };

/** The pieces of text, then the tools that the model called, if any, and the usage. */
export type ChatEvent = TextEvent | ToolCallsEvent | UsageEvent;

export type ChatProvider = {
  /** Aborting the signal closes the connection, which stops the model. */
  streamChat: (request: ChatRequest, signal?: AbortSignal) => AsyncGenerator<ChatEvent>;
};

export type EmbeddingResult = {
  embedding: number[];
  totalTokens: number;
};

export type EmbeddingProvider = {
  embed: (model: string, text: string) => Promise<EmbeddingResult>;
};
