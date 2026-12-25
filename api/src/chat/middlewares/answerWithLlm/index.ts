import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { AllowedModel } from '../../../controllers/llmController/limiter.ts';
import type { LlmLimiterDocument } from '../../../models/llmLimiter.ts';
import type { ChatContext, ChatMessage, ChatMiddleware } from '../../types.ts';
import type { Question } from './question.ts';
import type { StartedAnswer } from './streamAnswer.ts';

import { createAnswerStream } from '../../../controllers/llmController/answer.ts';
import {
  findOrCreateLimiter,
  getModelFromLimiter,
  incrementModelCount,
} from '../../../controllers/llmController/limiter.ts';
import { findUsableResponse } from '../../../controllers/llmController/semanticCache.ts';
import { buildPreparedAnswer } from '../../../controllers/responsesController/preparedAnswer.ts';
import { getSentResponseId } from '../../../controllers/responsesController/sentResponses.ts';
import { getSetting } from '../../../controllers/settingController/index.ts';
import { logError, logInfo } from '../../../utils/logger.ts';
import { TimeoutError } from '../../../utils/promise.ts';
import { answerWithError } from '../../answerWithError.ts';
import { logContextOf } from '../../logContext.ts';
import { getPreviousMessages } from '../../previousMessages.ts';
import { answerFromCache, cacheAnswer } from './cachedAnswer.ts';
import { lookUpQuestion } from './question.ts';
import { hasText, recordToolTrace, streamAnswer, waitForFirstText } from './streamAnswer.ts';

/**
 * Answers the questions that no prepared answer covers, from the semantic cache or with the LLM.
 *
 * It returns as soon as the LLM starts its text: the waiting message stops, and the visitor can write again. The next
 * steps run once the answer is complete, because the buttons and the input depend on the tools that the LLM called.
 */
export const answerWithLlm: ChatMiddleware = async (context, next) => {
  const { conversation, message } = context;
  if (message.responseId !== RESPONSE_ID.R_FALLBACK) return next();

  const limiter = await findOrCreateLimiter(conversation);
  const allowedModel = await getModelFromLimiter(limiter);
  if (!allowedModel) {
    setPreparedAnswer(message, RESPONSE_ID.R_LLM_QUOTA);
    return next();
  }

  const question = await lookUpQuestion(message);
  const { cache, language } = question;
  const cachedResponse = cache && findUsableResponse(cache, language);
  if (cachedResponse) {
    logInfo(logContextOf(conversation), 'Answered from the semantic cache', { semanticCacheId: cache._id });
    answerFromCache(message, cache, cachedResponse);
    return next();
  }

  const answer = await requestAnswer(context, { ...allowedModel, limiter, question });
  if (!answer) {
    setPreparedAnswer(message, RESPONSE_ID.R_LLM_TIMEOUT);
    return next();
  }
  void finishInBackground(context, answer, next);
};

function setPreparedAnswer(message: ChatMessage, responseId: string): void {
  message.responseId = responseId;
  message.responses = buildPreparedAnswer(responseId, message);
}

type AnswerRequest = { limiter: LlmLimiterDocument; question: Question } & AllowedModel;

/** Asks the LLM, and waits for its text to start. Undefined when it takes more than LLM_TIMEOUT. */
async function requestAnswer(
  { conversation, message }: ChatContext,
  { limiter, model, modelSize, question }: AnswerRequest,
): Promise<StartedAnswer | undefined> {
  const abortController = new AbortController();
  const { prompt, stream, toolTrace } = await createAnswerStream({
    conversationId: conversation._id,
    knowledges: question.knowledges,
    language: message.language,
    model,
    previousMessages: getPreviousMessages(conversation, message),
    question: question.text,
    signal: abortController.signal,
    userId: conversation.user._id.toString(),
  });
  try {
    const items = await waitForFirstText(stream, await getSetting('LLM_TIMEOUT'));
    // the quota counts only the answers that start in time
    await incrementModelCount(limiter, modelSize);
    return { items, model, modelSize, prompt, question, toolTrace };
  } catch (error) {
    // nobody will read this answer: the request must stop, or the LLM would write all of it, and bill it
    abortController.abort();
    recordToolTrace(message, toolTrace);
    if (!(error instanceof TimeoutError)) throw error;
    logInfo(logContextOf(conversation), 'The LLM did not start its answer in time', { model });
    return undefined;
  }
}

/** Never rejects: the reply has returned, so nothing would catch the error, and it would end the process. */
async function finishInBackground(
  context: ChatContext,
  answer: StartedAnswer,
  next: () => Promise<void>,
): Promise<void> {
  const { conversation, message } = context;
  try {
    await streamAnswer(context, answer);
    await cacheAnswer(message, answer).catch((error: unknown) => {
      // the visitor has their answer all the same
      logError(logContextOf(conversation), 'The answer was not cached', error);
    });
    await next();
  } catch (error) {
    // The error comes below a text already shown, or replaces an empty bubble. The layouts of the LLM were not shown: they
    // leave with the complete answer
    const options = hasText(message)
      ? { shownResponses: message.responses.slice(0, 1) }
      : { completesResponseId: getSentResponseId(message, 0) };
    await answerWithError(error, context, options);
  }
}
