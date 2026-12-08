/** OpenRouter adapter: chat completions and embeddings of the models OpenRouter routes, with its official SDK. */
import { OpenRouter } from '@openrouter/sdk';

import type { ChatEvent, ChatProvider, ChatRequest, EmbeddingProvider, EmbeddingResult } from '../types.ts';

import { OPENROUTER_API_KEY } from '../../../../config/index.js';

let client: OpenRouter | undefined;

/** The client, created on first use: the API starts without OPENROUTER_API_KEY when no setting names OpenRouter. */
export function getOpenRouterClient(): OpenRouter {
  client ??= new OpenRouter({ apiKey: OPENROUTER_API_KEY ?? '' });
  return client;
}

async function* streamChat({
  messages,
  model,
  reasoningEffort,
  system,
  userId,
}: ChatRequest): AsyncGenerator<ChatEvent> {
  const stream = await getOpenRouterClient().chat.send({
    chatRequest: {
      messages: [{ content: system, role: 'system' }, ...messages],
      model,
      ...(reasoningEffort && { reasoning: { effort: reasoningEffort } }),
      // the last chunk always carries the usage
      stream: true,
      user: userId,
    },
  });
  for await (const chunk of stream) {
    // a provider that fails after the stream started sends an error chunk instead of an HTTP error
    if (chunk.error) throw new Error(`OpenRouter stream error ${String(chunk.error.code)}: ${chunk.error.message}`);
    const text = chunk.choices[0]?.delta.content;
    if (text) yield { text, type: 'text' };
    if (chunk.usage) {
      const { completionTokens, completionTokensDetails, cost, promptTokens, totalTokens } = chunk.usage;
      const reasoningTokens = completionTokensDetails?.reasoningTokens;
      yield {
        type: 'usage',
        usage: {
          ...(typeof cost === 'number' && { costUsd: cost }),
          inputTokens: promptTokens,
          outputTokens: completionTokens,
          ...(typeof reasoningTokens === 'number' && { reasoningTokens }),
          totalTokens,
        },
      };
    }
  }
}

async function embed(model: string, text: string): Promise<EmbeddingResult> {
  const response = await getOpenRouterClient().embeddings.generate({
    requestBody: { encodingFormat: 'float', input: text, model },
  });
  const embedding = typeof response === 'string' ? undefined : response.data[0]?.embedding;
  if (!Array.isArray(embedding)) throw new Error(`OpenRouter returned no embedding for the model ${model}`);
  return { embedding, totalTokens: typeof response === 'string' ? 0 : (response.usage?.totalTokens ?? 0) };
}

export const openRouterProvider: ChatProvider & EmbeddingProvider = { embed, streamChat };
