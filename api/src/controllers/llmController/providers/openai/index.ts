/** OpenAI adapter: chat completions and embeddings with the official SDK. */
/* eslint-disable @typescript-eslint/naming-convention -- the OpenAI API fields are snake_case */
import OpenAI from 'openai';

import type { ChatEvent, ChatProvider, ChatRequest, EmbeddingProvider, EmbeddingResult } from '../types.ts';

import { OPENAI_API_KEY } from '../../../../config/index.ts';

let client: OpenAI | undefined;

/** The client, created on first use: the API starts without OPENAI_API_KEY when no setting names OpenAI. */
export function getOpenAiClient(): OpenAI {
  client ??= new OpenAI({ apiKey: OPENAI_API_KEY });
  return client;
}

async function* streamChat({
  messages,
  model,
  reasoningEffort,
  system,
  userId,
}: ChatRequest): AsyncGenerator<ChatEvent> {
  const stream = await getOpenAiClient().chat.completions.create({
    messages: [{ content: system, role: 'system' }, ...messages],
    model,
    // reasoning models reject the sampling parameters (temperature, penalties): only their defaults are used
    ...(reasoningEffort && { reasoning_effort: reasoningEffort }),
    safety_identifier: userId,
    stream: true,
    stream_options: { include_usage: true },
  });
  for await (const chunk of stream) {
    const text = chunk.choices[0]?.delta.content;
    if (text) yield { text, type: 'text' };
    // the last chunk has no choice, only the usage
    if (chunk.usage) {
      const reasoningTokens = chunk.usage.completion_tokens_details?.reasoning_tokens;
      yield {
        type: 'usage',
        usage: {
          inputTokens: chunk.usage.prompt_tokens,
          outputTokens: chunk.usage.completion_tokens,
          ...(reasoningTokens !== undefined && { reasoningTokens }),
          totalTokens: chunk.usage.total_tokens,
        },
      };
    }
  }
}

async function embed(model: string, text: string): Promise<EmbeddingResult> {
  const response = await getOpenAiClient().embeddings.create({ encoding_format: 'float', input: text, model });
  const embedding = response.data[0]?.embedding;
  if (!embedding) throw new Error(`OpenAI returned no embedding for the model ${model}`);
  return { embedding, totalTokens: response.usage.total_tokens };
}

export const openAiProvider: ChatProvider & EmbeddingProvider = { embed, streamChat };
