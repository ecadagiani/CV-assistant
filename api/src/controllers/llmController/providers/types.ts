/** Contract shared by the LLM providers: one adapter per provider, chosen by the provider:model settings. */

export type ProviderName = 'anthropic' | 'openai' | 'openrouter';

/** The values of the LLM_REASONING_EFFORT setting; each provider maps them to its own parameter. */
export type ReasoningEffort = 'high' | 'low' | 'max' | 'medium' | 'minimal' | 'none' | 'xhigh';

export type ChatMessage = {
  content: string;
  role: 'assistant' | 'user';
};

/** A tool as the model sees it. */
export type ToolDefinition = {
  description: string;
  /** The JSON Schema of the input, an object. */
  inputSchema: Record<string, unknown>;
  name: string;
};

/** A tool that the model asks to run. */
export type ToolCall = {
  /** Given by the provider: the result names it. */
  id: string;
  /** What the model wrote, checked by nothing: undefined when it is not valid JSON. */
  input: unknown;
  name: string;
};

/** One turn of the model that called tools, and what it gets back. */
export type ToolRound = {
  /** One result for each call of the turn: the providers refuse a call left without one. */
  results: { callId: string; text: string }[];
  /**
   * The turn in the shape of its provider, sent back unchanged, except for the blank text that Anthropic refuses:
   * Anthropic and OpenAI put in it the reasoning that led to the calls. Only the adapter that produced it reads it.
   */
  turn: unknown;
  /** The `withheldTools` of the request that gave this turn, when it had some. */
  withheldTools?: string[];
};

export type ChatRequest = {
  /** The history then the question, starting with a user message. */
  messages: ChatMessage[];
  /** The model id of the provider, without the provider prefix of the settings. */
  model: string;
  /** Omitted: the provider's default. */
  reasoningEffort?: ReasoningEffort;
  /** The tool rounds that already followed the question, oldest first: the model goes on from there. */
  rounds?: ToolRound[];
  system: string;
  /**
   * The tools, the same in every request of an answer: Anthropic refuses the reasoning of an earlier round when they
   * changed since. To take one back, name it in `withheldTools`.
   */
  tools?: ToolDefinition[];
  /** Opaque id of the visitor, for the abuse detection of the provider. */
  userId: string;
  /** The names of the tools that the model may not call in this request. */
  withheldTools?: string[];
};

/** What the request cost, as the provider reports it at the end of the stream. */
export type ChatUsage = {
  /** In dollars, when the provider returns it (OpenRouter). */
  costUsd?: number;
  /** The prompt, history and system included, cached tokens too. */
  inputTokens: number;
  /** The answer, reasoning included. */
  outputTokens: number;
  /** The part of outputTokens spent reasoning, when the provider tells it apart (OpenAI, OpenRouter). */
  reasoningTokens?: number;
  totalTokens: number;
};

export type TextEvent = { text: string; type: 'text' };
export type UsageEvent = { type: 'usage'; usage: ChatUsage };
/** The calls of the turn, sent once all are complete, with the turn to give back in the next request (ToolRound). */
export type ToolCallsEvent = { calls: ToolCall[]; turn: unknown; type: 'toolCalls' };

/** A piece of the answer; then, once each at the end, the tools the model called, if any, and the usage. */
export type ChatEvent = TextEvent | ToolCallsEvent | UsageEvent;

export type ChatProvider = {
  streamChat: (request: ChatRequest) => AsyncGenerator<ChatEvent>;
};

export type EmbeddingResult = {
  embedding: number[];
  totalTokens: number;
};

export type EmbeddingProvider = {
  embed: (model: string, text: string) => Promise<EmbeddingResult>;
};
