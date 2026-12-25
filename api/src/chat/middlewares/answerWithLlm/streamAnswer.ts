import { Types } from 'mongoose';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { ModelSize } from '../../../constants.ts';
import type { LlmStreamItem } from '../../../controllers/llmController/completion.ts';
import type { ToolTrace } from '../../../controllers/llmController/tools/types.ts';
import type { StoredResponse } from '../../../models/message/index.ts';
import type { ChatContext, ChatMessage } from '../../types.ts';
import type { Question } from './question.ts';

import { RESPONSE_TYPE } from '../../../constants.ts';
import { buildDisplayedLayouts } from '../../../controllers/llmController/tools/displayLayout.ts';
import { formatStreamStartToFront, getSentResponseId } from '../../../controllers/responsesController/sentResponses.ts';
import { withTimeout } from '../../../utils/promise.ts';

type AnswerItems = AsyncIterable<LlmStreamItem> | LlmStreamItem[];

/** An answer of the LLM whose text has started. */
export type StartedAnswer = {
  /** What the LLM still has to give (see waitForFirstText). */
  items: AnswerItems;
  model: string;
  modelSize: ModelSize;
  prompt: string;
  question: Question;
  toolTrace: ToolTrace;
};

/**
 * Waits for the text of the LLM to start, whatever the tools it calls before, and gives the items to show. The first
 * one is left out unless it is the last: each item repeats the text of those before it.
 *
 * @throws {TimeoutError} When the time is up.
 */
export async function waitForFirstText(stream: AsyncGenerator<LlmStreamItem>, timeoutMs: number): Promise<AnswerItems> {
  const first = await withTimeout(stream.next(), timeoutMs);
  return !first.done && first.value.isDone ? [first.value] : stream;
}

/**
 * Sends the text of the LLM to the page as it comes, then adds the layouts that the LLM displays. The message always
 * holds what the visitor sees.
 *
 * @throws {Error} When the stream fails, or ends without a text to show.
 */
export async function streamAnswer(
  { conversation, message, socket }: ChatContext,
  { items, model, modelSize, toolTrace }: Pick<StartedAnswer, 'items' | 'model' | 'modelSize' | 'toolTrace'>,
): Promise<void> {
  message.responseId = RESPONSE_ID.R_LLM;
  message.responses = [toTextResponse('')];
  message.generated = true;
  message.model = model;
  message.modelSize = modelSize;
  message.repliedAt = new Date();
  socket.sendResponses(formatStreamStartToFront(message, conversation));

  let completionTokens = 0;
  try {
    for await (const item of items) {
      socket.sendStream(getSentResponseId(message, 0), item.text, item.isDone);
      message.responses = [toTextResponse(item.text)];
      if (item.isDone) completionTokens = item.totalTokens;
    }
  } finally {
    recordToolTrace(message, toolTrace);
  }
  message.responses.push(...buildDisplayedLayouts(message));
  message.tokens = { completion: completionTokens, embedding: message.tokens?.embedding };
  if (!hasText(message)) throw new Error('The LLM answered without text');
}

/** Adds to the message what the tools of the LLM left, also when no answer followed. */
export function recordToolTrace(
  message: ChatMessage,
  { embeddingTokens, searchedKnowledges, toolCalls }: ToolTrace,
): void {
  message.knowledges = [...searchedKnowledges.map((id) => new Types.ObjectId(id)), ...message.knowledges];
  message.tokens = { embedding: (message.tokens?.embedding ?? 0) + embeddingTokens };
  message.toolCalls = toolCalls;
}

/** The text of the LLM is the first response of its message. */
function toTextResponse(text: string): StoredResponse {
  return { content: { isVerified: false, text }, type: RESPONSE_TYPE.LLM_RESPONSE };
}

export function getAnswerText(message: ChatMessage): string {
  return (message.responses[0]?.content as { text: string }).text; // as toTextResponse makes it
}

/** Whether the LLM has written something that the visitor can see. */
export function hasText(message: ChatMessage): boolean {
  return getAnswerText(message).trim() !== '';
}
