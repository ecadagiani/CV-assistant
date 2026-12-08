/** Anthropic adapter: Claude chat with the official SDK. Anthropic has no embeddings API. */
/* eslint-disable @typescript-eslint/naming-convention -- the Anthropic API fields are snake_case */
import Anthropic from '@anthropic-ai/sdk';

import type { ChatEvent, ChatProvider, ChatRequest, ReasoningEffort } from '../types.ts';

import { ANTHROPIC_API_KEY } from '../../../../config/index.js';

// the answers are short, but thinking tokens count in max_tokens too
const MAX_TOKENS = 16_000;

type AnthropicEffort = 'high' | 'low' | 'max' | 'medium' | 'xhigh';

let client: Anthropic | undefined;

/** The client, created on first use: the API starts without ANTHROPIC_API_KEY when no setting names Anthropic. */
export function getAnthropicClient(): Anthropic {
  client ??= new Anthropic({ apiKey: ANTHROPIC_API_KEY ?? null });
  return client;
}

/** Claude's effort goes from low to max: none and minimal, which only OpenAI models know, become low. */
function toAnthropicEffort(effort: ReasoningEffort): AnthropicEffort {
  return effort === 'none' || effort === 'minimal' ? 'low' : effort;
}

async function* streamChat({
  messages,
  model,
  reasoningEffort,
  system,
  userId,
}: ChatRequest): AsyncGenerator<ChatEvent> {
  const stream = getAnthropicClient().messages.stream({
    max_tokens: MAX_TOKENS,
    // the API rejects an empty text block, the OpenAI API accepts it
    messages: messages.filter(({ content }) => content.trim() !== ''),
    metadata: { user_id: userId },
    model,
    ...(reasoningEffort && { output_config: { effort: toAnthropicEffort(reasoningEffort) } }),
    system,
  });
  for await (const event of stream) {
    if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
      yield { text: event.delta.text, type: 'text' };
    }
  }
  const { usage } = await stream.finalMessage();
  // input_tokens leaves out the cached part of the prompt
  const inputTokens =
    usage.input_tokens + (usage.cache_creation_input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0);
  yield {
    type: 'usage',
    usage: { inputTokens, outputTokens: usage.output_tokens, totalTokens: inputTokens + usage.output_tokens },
  };
}

export const anthropicProvider: ChatProvider = { streamChat };
