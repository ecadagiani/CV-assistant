/**
 * OpenAI adapter: the Responses API and the embeddings, with the official SDK. The chat completions API takes no tool
 * for a model that reasons.
 */
/* eslint-disable @typescript-eslint/naming-convention -- the OpenAI API fields are snake_case */
import OpenAI from 'openai';

import type { ChatEvent, ChatProvider, ChatRequest, ChatUsage, EmbeddingProvider, EmbeddingResult } from './types.ts';

import { OPENAI_API_KEY } from '../../../config.ts';
import { parseToolInput } from './toolInput.ts';

let client: OpenAI | undefined;

/** The client, created on first use: the API starts without OPENAI_API_KEY when no setting names OpenAI. */
export function getOpenAiClient(): OpenAI {
  client ??= new OpenAI({ apiKey: OPENAI_API_KEY });
  return client;
}

/** The tool parameters: `tools` never changes during an answer, `tool_choice` withholds some of them. */
function toToolParams({ tools = [], withheldTools = [] }: ChatRequest) {
  if (tools.length === 0) return {};
  const params = {
    tools: tools.map(({ description, inputSchema, name }) => ({
      description,
      name,
      parameters: inputSchema,
      // strict refuses an optional field, and the inputs are checked against the schema of the tool anyway
      strict: false,
      type: 'function' as const,
    })),
  };
  if (withheldTools.length === 0) return params;
  const allowed = tools.filter(({ name }) => !withheldTools.includes(name));
  if (allowed.length === 0) return { ...params, tool_choice: 'none' as const };
  return {
    ...params,
    tool_choice: {
      mode: 'auto' as const,
      tools: allowed.map(({ name }) => ({ name, type: 'function' })),
      type: 'allowed_tools' as const,
    },
  };
}

function toInput({ messages, rounds = [] }: ChatRequest): OpenAI.Responses.ResponseInput {
  return [
    ...messages,
    ...rounds.flatMap(({ results, turn }) => [
      // the output of an earlier response of this adapter, reasoning items included
      ...(turn as OpenAI.Responses.ResponseInput),
      ...results.map(({ callId, text }) => ({
        call_id: callId,
        output: text,
        type: 'function_call_output' as const,
      })),
    ]),
  ];
}

function toChatUsage(usage: OpenAI.Responses.ResponseUsage): ChatUsage {
  return {
    inputTokens: usage.input_tokens,
    outputTokens: usage.output_tokens,
    reasoningTokens: usage.output_tokens_details.reasoning_tokens,
    totalTokens: usage.total_tokens,
  };
}

async function* streamChat(request: ChatRequest, signal?: AbortSignal): AsyncGenerator<ChatEvent> {
  const { model, reasoningEffort, system, userId } = request;
  const stream = await getOpenAiClient().responses.create(
    {
      input: toInput(request),
      instructions: system,
      model,
      // reasoning models reject the sampling parameters (temperature, penalties): only their defaults are used
      ...(reasoningEffort && { reasoning: { effort: reasoningEffort } }),
      safety_identifier: userId,
      // OpenAI keeps nothing: the reasoning comes back encrypted, to be sent again
      store: false,
      stream: true,
      ...toToolParams(request),
    },
    { signal },
  );
  const turn: OpenAI.Responses.ResponseOutputItem[] = [];
  for await (const event of stream) {
    if (event.type === 'response.output_text.delta') yield { text: event.delta, type: 'text' };
    if (event.type === 'response.output_item.done') turn.push(event.item);
    // a request that fails after the stream started sends an event instead of an HTTP error
    if (event.type === 'error') throw new Error(`OpenAI stream error: ${event.message}`);
    if (event.type === 'response.failed') {
      throw new Error(`OpenAI stream error: ${event.response.error?.message ?? 'no detail'}`);
    }
    if ((event.type === 'response.completed' || event.type === 'response.incomplete') && event.response.usage) {
      yield { type: 'usage', usage: toChatUsage(event.response.usage) };
    }
  }
  const calls = turn.flatMap((item) =>
    item.type === 'function_call' ? [{ id: item.call_id, input: parseToolInput(item.arguments), name: item.name }] : [],
  );
  if (calls.length > 0) yield { calls, turn, type: 'toolCalls' };
}

async function embed(model: string, text: string): Promise<EmbeddingResult> {
  const response = await getOpenAiClient().embeddings.create({ encoding_format: 'float', input: text, model });
  const embedding = response.data[0]?.embedding;
  if (!embedding) throw new Error(`OpenAI returned no embedding for the model ${model}`);
  return { embedding, totalTokens: response.usage.total_tokens };
}

export const openAiProvider: ChatProvider & EmbeddingProvider = { embed, streamChat };
