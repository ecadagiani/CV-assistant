/** OpenRouter adapter: chat completions and embeddings of the models OpenRouter routes, with its official SDK. */
import type { ChatAssistantMessage, ChatStreamToolCall, ChatToolCall } from '@openrouter/sdk/models';

import { OpenRouter } from '@openrouter/sdk';

import type { ChatEvent, ChatProvider, ChatRequest, EmbeddingProvider, EmbeddingResult } from '../types.ts';

import { OPENROUTER_API_KEY } from '../../../../config/index.ts';
import { parseToolInput } from '../toolInput/index.ts';

let client: OpenRouter | undefined;

/** The client, created on first use: the API starts without OPENROUTER_API_KEY when no setting names OpenRouter. */
export function getOpenRouterClient(): OpenRouter {
  client ??= new OpenRouter({ apiKey: OPENROUTER_API_KEY ?? '' });
  return client;
}

/**
 * The tool parameters. OpenRouter checks the calls of the earlier rounds against `tools`, so the list stays whole when
 * no tool may be called. It has no parameter to withhold only some of them: these leave the list.
 */
function toToolParams({ tools = [], withheldTools = [] }: ChatRequest) {
  if (tools.length === 0) return {};
  const allowed = tools.filter(({ name }) => !withheldTools.includes(name));
  const isNoneAllowed = allowed.length === 0;
  return {
    ...(isNoneAllowed && { toolChoice: 'none' as const }),
    tools: (isNoneAllowed ? tools : allowed).map(({ description, inputSchema, name }) => ({
      function: { description, name, parameters: inputSchema },
      type: 'function' as const,
    })),
  };
}

/** Completes the calls of a turn with the pieces of a chunk, each naming the index of its call. */
function addToolCallPieces(toolCalls: ChatToolCall[], pieces: ChatStreamToolCall[]): void {
  for (const { function: piece, id, index } of pieces) {
    const call = (toolCalls[index] ??= { function: { arguments: '', name: '' }, id: '', type: 'function' });
    call.id ||= id ?? '';
    call.function.name ||= piece?.name ?? '';
    call.function.arguments += piece?.arguments ?? '';
  }
}

async function* streamChat(request: ChatRequest): AsyncGenerator<ChatEvent> {
  const { messages, model, reasoningEffort, rounds = [], system, userId } = request;
  const stream = await getOpenRouterClient().chat.send({
    chatRequest: {
      messages: [
        { content: system, role: 'system' },
        ...messages,
        ...rounds.flatMap(({ results, turn }) => [
          // the turn that an earlier request of this adapter built below
          turn as ChatAssistantMessage,
          ...results.map(({ callId, text }) => ({ content: text, role: 'tool' as const, toolCallId: callId })),
        ]),
      ],
      model,
      ...(reasoningEffort && { reasoning: { effort: reasoningEffort } }),
      // the last chunk always carries the usage
      stream: true,
      user: userId,
      ...toToolParams(request),
    },
  });
  let content = '';
  const reasoningDetails: NonNullable<ChatAssistantMessage['reasoningDetails']> = [];
  const toolCalls: ChatToolCall[] = [];
  for await (const chunk of stream) {
    // a provider that fails after the stream started sends an error chunk instead of an HTTP error
    if (chunk.error) throw new Error(`OpenRouter stream error ${String(chunk.error.code)}: ${chunk.error.message}`);
    const delta = chunk.choices[0]?.delta;
    if (delta?.content) {
      content += delta.content;
      yield { text: delta.content, type: 'text' };
    }
    reasoningDetails.push(...(delta?.reasoningDetails ?? []));
    addToolCallPieces(toolCalls, delta?.toolCalls ?? []);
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
  if (toolCalls.length > 0) {
    const turn: ChatAssistantMessage = {
      content,
      ...(reasoningDetails.length > 0 && { reasoningDetails }),
      role: 'assistant',
      toolCalls,
    };
    const calls = toolCalls.map(({ function: { arguments: json, name }, id }) => ({
      id,
      input: parseToolInput(json),
      name,
    }));
    yield { calls, turn, type: 'toolCalls' };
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
