/** The LLM answer of the chat, from the provider named by the model id (see providers/index.ts). */
import type { ChatUsage } from '../providers/types.ts';

import { logInfo } from '../../../utils/logger/index.ts';
import { getSetting } from '../../settingController/index.ts';
import { getChatProvider, parseModelId, parseReasoningEffort } from '../providers/index.ts';

/** A previous exchange of the conversation, as parsePreviousMessagesForLLM returns it. */
export type PreviousExchange = {
  assistant: string;
  user: string;
};

/** The whole answer so far after each piece of text, then a last item with isDone and the tokens of the request. */
export type LlmStreamItem = {
  content?: string;
  isDone: boolean;
  isStreamDone: boolean;
  response: string;
  totalTokens?: number;
};

/**
 * Streams the answer of the LLM to the question.
 *
 * @param prompt - The system prompt (see createPrompt).
 * @param userQuestion - The question of the visitor.
 * @param userId - The id of the visitor, a MongoDB ObjectId in the chat.
 * @param previousMessages - The history, oldest first.
 * @param options.model - The provider:model id of the model, a LLM_SLIM_MODEL or LLM_LARGE_MODEL setting.
 * @throws {Error} When the model id or the LLM_REASONING_EFFORT setting is invalid, or the provider fails: on the
 *   first next() if it happens before the first piece of text.
 */
export async function* streamLlmResponse(
  prompt: string,
  userQuestion: string,
  userId: { toString: () => string },
  previousMessages: PreviousExchange[] = [],
  { model }: { model: string },
): AsyncGenerator<LlmStreamItem> {
  const { model: providerModel, provider } = parseModelId(model);
  const reasoningEffort = parseReasoningEffort(await getSetting('LLM_REASONING_EFFORT'));
  const logContext = { userId: userId.toString() };
  void logInfo(logContext, 'LLM request', {
    model: providerModel,
    provider,
    reasoningEffort: reasoningEffort ?? 'default',
  });
  const startedAt = Date.now();
  let firstTokenMs: number | undefined;

  const events = getChatProvider(provider).streamChat({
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
  });

  let response = '';
  let usage: ChatUsage | undefined;
  for await (const event of events) {
    if (event.type === 'usage') {
      ({ usage } = event);
    } else if (event.type === 'text') {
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

/**
 * The whole answer of the LLM at once, for the admin test route.
 *
 * @see streamLlmResponse for the parameters.
 */
export async function getLlmResponse(
  prompt: string,
  userQuestion: string,
  userId: { toString: () => string },
  previousMessages: PreviousExchange[] = [],
  options: { model: string },
): Promise<{ response: string; totalTokens: number }> {
  let result = { response: '', totalTokens: 0 };
  for await (const { isDone, response, totalTokens } of streamLlmResponse(
    prompt,
    userQuestion,
    userId,
    previousMessages,
    options,
  )) {
    if (isDone) result = { response, totalTokens: totalTokens ?? 0 };
  }
  return result;
}
