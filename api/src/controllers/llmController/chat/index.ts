/** The LLM answer of the chat, from the provider named by the model id (see providers/index.ts). */
import _ from 'lodash';

import type { ChatRequest, ChatUsage } from '../providers/types.ts';
import type { ToolContext } from '../tools/types.ts';

import { logInfo } from '../../../utils/logger/index.ts';
import { getSettings } from '../../settingController/index.ts';
import { getChatProvider, parseModelId, parseReasoningEffort } from '../providers/index.ts';
import { streamWithTools } from '../tools/index.ts';

/** A previous exchange of the conversation, as parsePreviousMessagesForLLM returns it. */
export type PreviousExchange = {
  assistant: string;
  user: string;
};

/** The whole answer so far after each piece of text, then a last item with isDone and the tokens of its requests. */
export type LlmStreamItem = {
  content?: string;
  isDone: boolean;
  isStreamDone: boolean;
  response: string;
  totalTokens?: number;
};

/** Adds the usage of one request to that of the requests before it. */
function addUsage(total: ChatUsage | undefined, usage: ChatUsage): ChatUsage {
  return _.mergeWith({ ...total }, usage, (sum: number | undefined, value: number) => (sum ?? 0) + value);
}

/**
 * Streams the answer of the LLM to the question, over as many requests as its tools need.
 *
 * @param prompt - The system prompt (see createPrompt).
 * @param userQuestion - The question of the visitor.
 * @param userId - The id of the visitor, a MongoDB ObjectId in the chat.
 * @param previousMessages - The history, oldest first.
 * @param options.context - The answer being built, for the tools.
 * @param options.model - The provider:model id of the model, a LLM_SLIM_MODEL or LLM_LARGE_MODEL setting.
 * @param options.signal - Aborted when nobody waits for the answer any more (see streamWithTools).
 * @throws {Error} When the model id or the LLM_REASONING_EFFORT setting is invalid, or the provider fails: on the
 *   first next() if it happens before the first piece of text.
 */
export async function* streamLlmResponse(
  prompt: string,
  userQuestion: string,
  userId: { toString: () => string },
  previousMessages: PreviousExchange[] = [],
  { context, model, signal }: { context: ToolContext; model: string; signal?: AbortSignal | undefined },
): AsyncGenerator<LlmStreamItem> {
  const { model: providerModel, provider } = parseModelId(model);
  const { LLM_REASONING_EFFORT, LLM_TOOL_ROUNDS_MAX } = await getSettings(
    'LLM_REASONING_EFFORT',
    'LLM_TOOL_ROUNDS_MAX',
  );
  const reasoningEffort = parseReasoningEffort(LLM_REASONING_EFFORT);
  const logContext = { userId: userId.toString() };
  void logInfo(logContext, 'LLM request', {
    model: providerModel,
    provider,
    reasoningEffort: reasoningEffort ?? 'default',
  });
  const startedAt = Date.now();
  let firstTokenMs: number | undefined;

  const request: ChatRequest = {
    messages: [
      ...previousMessages.flatMap(({ assistant, user }) => [
        { content: user, role: 'user' as const },
        { content: assistant, role: 'assistant' as const },
      ]),
      { content: userQuestion, role: 'user' },
    ],
    model: providerModel,
    ...(reasoningEffort && { reasoningEffort }),
    system: prompt,
    userId: userId.toString(),
  };
  const options = { maxRounds: LLM_TOOL_ROUNDS_MAX, signal };

  let response = '';
  let usage: ChatUsage | undefined;
  for await (const event of streamWithTools(getChatProvider(provider), request, context, options)) {
    if (event.type === 'usage') {
      usage = addUsage(usage, event.usage);
    } else {
      firstTokenMs ??= Date.now() - startedAt;
      response += event.text;
      yield { content: event.text, isDone: false, isStreamDone: false, response };
    }
  }
  void logInfo(logContext, 'LLM response', {
    durationMs: Date.now() - startedAt,
    firstTokenMs,
    model: providerModel,
    provider,
    ...usage,
  });
  yield { isDone: true, isStreamDone: true, response, totalTokens: usage?.totalTokens ?? 0 };
}
