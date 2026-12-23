import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { ChatMiddleware } from '../../types.ts';

import { getMessageId } from '../../../controllers/formatController/index.ts';
import {
  checkSemanticCache,
  findUsableResponse,
  retrieveKnowledges,
  startAnswer,
} from '../../../controllers/llmController/index.ts';
import {
  getLlmLimiterForConversation,
  getModelFromLimiter,
  incrementModelCount,
} from '../../../controllers/llmController/limiter/index.ts';
import { getResponse } from '../../../controllers/responsesController/responses/index.ts';
import { getSetting } from '../../../controllers/settingController/index.ts';
import { logError, logInfo } from '../../../utils/logger/index.ts';
import { TimeoutError, withTimeout } from '../../../utils/promise/index.ts';
import { handleError } from '../errorChat/index.ts';
import { answerFromCache, cacheAnswer } from './cachedAnswer.ts';
import { hasText, streamAnswer, toTextResponse } from './streamAnswer.ts';

/**
 * Answers with the LLM, or from the semantic cache, the questions that no prepared answer covers. The rest of the
 * chain runs once the answer is complete, because the buttons and the input depend on the tools that the LLM called.
 * The middleware itself resolves as soon as the text starts: the waiting message and the one-reply lock end there.
 */
const llmResponseMiddleware: ChatMiddleware = (socket, conversation) => (next) => async (message) => {
  if (message.responseId !== RESPONSE_ID.R_FALLBACK) {
    await next(message);
    return;
  }
  const logContext = { conversationId: conversation._id, userId: conversation.user._id };

  // check limiter
  const llmLimiter = await getLlmLimiterForConversation(conversation);
  const { model, modelSize } = await getModelFromLimiter(llmLimiter);
  if (!modelSize || !model) {
    // the quota is spent: a text of its own says so, where the fallback text would say the question was not understood
    message.responseId = RESPONSE_ID.R_LLM_QUOTA;
    message.responses = getResponse(RESPONSE_ID.R_LLM_QUOTA)(message);
    await next(message);
    return;
  }

  // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing -- an empty detected language counts as none
  const questionLanguage = message.detectedLanguage || message.language;
  const question = message.userMessage.content?.text;
  if (question === undefined) throw new TypeError('The user message has no text');

  // Prepare message: its first response is the text of the LLM
  message.responseId = RESPONSE_ID.R_LLM;
  message.responses = [toTextResponse('')];

  // Check semantic cache
  const {
    questionEmbedding,
    semanticCache,
    totalTokens: embeddingTokens,
  } = await checkSemanticCache(question, questionLanguage, message._id);

  // Record the knowledge of the question, even for an answer from the cache: the next answers read it
  const { knowledges } = await retrieveKnowledges(message, { questionEmbedding });
  // a copy: search_knowledge adds its entries to the message during the stream
  const retrievedKnowledges = [...message.knowledges];
  // set before the stream, because search_knowledge adds the tokens of its queries to them
  message.tokens = { embedding: embeddingTokens };

  const cachedResponse = semanticCache && findUsableResponse(semanticCache, questionLanguage);
  if (cachedResponse) {
    void logInfo(logContext, 'LLM Response - Semantic cache catch question', { question });
    answerFromCache(message, semanticCache, cachedResponse);
    await next(message);
    return;
  }

  const LLM_TIMEOUT = await getSetting('LLM_TIMEOUT');
  const abortController = new AbortController();
  const { prompt, stream } = await startAnswer(conversation, message, {
    knowledges,
    model,
    question,
    signal: abortController.signal,
    userId: conversation.user._id,
  });

  try {
    // start the stream with a timeout: it covers the wait for the first text, whatever the tools called before it
    void logInfo(logContext, 'LLM Response - Start stream', { question });
    const first = await withTimeout(stream.next(), LLM_TIMEOUT);
    // next() took the first item: the ones after it repeat its text, but an answer without text has no other
    const items = !first.done && first.value.isDone ? [first.value] : stream;

    // count the answer in the quota only once the LLM has started to answer in time
    await incrementModelCount(llmLimiter, modelSize);

    message.model = model;
    message.modelSize = modelSize;
    message.generated = true;
    void logInfo(logContext, 'LLM Response - Stream started');

    const finishAnswer = async () => {
      try {
        await streamAnswer(socket, conversation, message, items);
        await cacheAnswer(message, semanticCache, {
          language: questionLanguage,
          prompt,
          question,
          questionEmbedding,
          retrievedKnowledges,
        });
        await next(message);
      } catch (error) {
        void logError(logContext, 'LLM Response - Error during the stream', { error, question });
        // an empty bubble would stay above the error, a text already shown is kept
        await handleError(error, [message], socket, conversation, {
          completesResponseId: hasText(message) ? undefined : getMessageId(message, 0),
        });
      }
    };
    void finishAnswer(); // without waiting for it: see the top of the middleware
  } catch (error) {
    // nobody reads the stream after a timeout or a failure: close it once its pending chunk arrives, or before it
    // runs a tool or sends another request, instead of paying for the whole answer (a no-op when the stream itself failed)
    abortController.abort();
    void stream.return(undefined).catch(() => undefined);
    if (!(error instanceof TimeoutError)) throw error;
    void logInfo(logContext, 'LLM Response - Timeout error', { question });
    message.responseId = RESPONSE_ID.R_LLM_TIMEOUT;
    message.responses = getResponse(RESPONSE_ID.R_LLM_TIMEOUT)(message);
    await next(message);
  }
};

export default llmResponseMiddleware;
