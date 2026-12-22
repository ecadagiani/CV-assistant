import { Types } from 'mongoose';
import sanitizeHtml from 'sanitize-html';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { SemanticCacheDocument } from '../../../models/semanticCache/index.ts';
import type { ChatMiddleware } from '../../types.ts';

import { RESPONSE_TYPE } from '../../../constants.ts';
import { getMessageId } from '../../../controllers/formatController/index.ts';
import {
  checkSemanticCache,
  createPrompt,
  getKnowledges,
  getPreviousKnowledges,
  parsePreviousMessagesForLLM,
  streamLlmResponse,
} from '../../../controllers/llmController/index.ts';
import {
  getLlmLimiterForConversation,
  getModelFromLimiter,
  incrementModelCount,
} from '../../../controllers/llmController/limiter/index.ts';
import {
  addResponseToSemanticCache,
  createSemanticCache,
} from '../../../controllers/llmController/semanticCache/index.ts';
import { getResponse } from '../../../controllers/responsesController/responses/index.ts';
import { getSetting } from '../../../controllers/settingController/index.ts';
import { logError, logInfo } from '../../../utils/logger/index.ts';
import { TimeoutError, withTimeout } from '../../../utils/promise/index.ts';
import { handleError } from '../errorChat/index.ts';

const llmResponseMiddleware: ChatMiddleware = (socket, conversation) => (next) => async (message) => {
  if (message.responseId !== RESPONSE_ID.R_FALLBACK) {
    await next(message);
    return;
  }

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

  // Prepare message
  message.responseId = RESPONSE_ID.R_LLM;
  message.responses = [];

  // Check semantic cache
  const {
    questionEmbedding,
    semanticCache,
    totalTokens: embeddingTokens,
  } = await checkSemanticCache(question, message._id);

  // Record the knowledge of the question, even for an answer from the cache: the next answers read it
  const { knowledges } = await getKnowledges({ questionEmbedding });
  message.knowledges = knowledges.map(({ knowledgeId }) => new Types.ObjectId(knowledgeId));

  const semanticCacheResponse = semanticCache?.responses.find((r) => r.language === questionLanguage);
  if (semanticCache?.shouldUseCache && semanticCacheResponse) {
    // Response already exists in cache, and can be used. So, send it
    void logInfo(
      { conversationId: conversation._id, userId: conversation.user._id },
      'LLM Response - Semantic cache catch question',
      { question },
    );

    message.responses = [
      {
        content: { isVerified: semanticCache.isVerified, text: semanticCacheResponse.response },
        type: RESPONSE_TYPE.LLM_RESPONSE,
      },
    ];
    message.tokens = { completion: 0, embedding: embeddingTokens };
    message.model = semanticCache.model;
    message.modelSize = semanticCache.modelSize;
    message.semanticCache = semanticCache._id;
    message.semanticCacheCreated = false;
    message.generated = false;
    await next(message);
    return;
  }

  // Create prompt
  const previousKnowledges = await getPreviousKnowledges(conversation, message);
  const prompt = await createPrompt([...knowledges, ...previousKnowledges], question);
  const previousMessages = await parsePreviousMessagesForLLM(conversation, message);

  // Create stream
  const LLM_TIMEOUT = await getSetting('LLM_TIMEOUT');
  const streamGenerator = streamLlmResponse(prompt, question, conversation.user._id, previousMessages, { model });

  try {
    // start the stream with a timeout
    void logInfo({ conversationId: conversation._id, userId: conversation.user._id }, 'LLM Response - Start stream', {
      question,
    });
    await withTimeout(streamGenerator.next(), LLM_TIMEOUT);

    // count the answer in the quota only once the LLM has started to answer in time
    await incrementModelCount(llmLimiter, modelSize);

    // add LLM message to responses
    message.responseId = RESPONSE_ID.R_LLM;
    message.model = model;
    message.modelSize = modelSize;
    message.generated = true;
    message.responses = [{ content: { isVerified: false, text: '' }, type: RESPONSE_TYPE.LLM_RESPONSE }];

    void logInfo({ conversationId: conversation._id, userId: conversation.user._id }, 'LLM Response - Stream started');

    // Pass to next middleware
    await next(message);

    const execStream = async () => {
      try {
        for await (const chunk of streamGenerator) {
          const { isDone, isStreamDone, response, totalTokens } = chunk;
          // send stream update to client, with message id to update the correct message
          const messageId = getMessageId(message, 0);
          socket.sendStream(messageId, response, isStreamDone);

          // if stream is done, update message with final response
          if (isDone) {
            // clean response, to avoid XSS
            const cleanedResponse = sanitizeHtml(response);

            if (semanticCache && !semanticCache.shouldUseCache) {
              // if semantic cache exists but not used, it's because the question have shouldUseCache = false
              message.semanticCache = semanticCache._id;
              message.semanticCacheCreated = false;
            } else {
              // save response in cache
              let createdSemanticCache: SemanticCacheDocument;
              // eslint-disable-next-line max-depth -- chat logic, split when it moves to TypeScript
              if (semanticCache) {
                // save response with new language in cache
                createdSemanticCache = await addResponseToSemanticCache({
                  language: questionLanguage,
                  response: cleanedResponse,
                  semanticCache,
                });
              } else {
                // create cache
                createdSemanticCache = await createSemanticCache({
                  language: questionLanguage,
                  messageId: message._id,
                  model,
                  modelSize,
                  prompt,
                  question,
                  questionEmbedding,
                  response: cleanedResponse,
                });
              }
              message.semanticCache = createdSemanticCache._id;
              message.semanticCacheCreated = true;
            }

            // update message with final response
            // the response created above, before the stream
            (message.responses[0]?.content as { text: string }).text = cleanedResponse;
            message.markModified('responses');
            message.tokens = { completion: totalTokens, embedding: embeddingTokens };
            await message.save();
            break;
          }
        }
      } catch (err) {
        void logError(
          { conversationId: conversation._id, userId: conversation.user._id },
          'LLM Response - Error in execStream',
          { error: err, question },
        );
        await handleError(err, [message], socket, conversation);
      }
    };
    void execStream(); // execute the stream, without waiting for it to finish
  } catch (error) {
    // nobody reads the stream after a timeout or a failure: close it once its pending chunk arrives,
    // instead of letting the provider generate the whole answer (a no-op when the stream itself failed)
    void streamGenerator.return(undefined).catch(() => undefined);
    if (error instanceof TimeoutError) {
      void logInfo(
        { conversationId: conversation._id, userId: conversation.user._id },
        'LLM Response - Timeout error',
        {
          question,
        },
      );
      message.responseId = RESPONSE_ID.R_LLM_TIMEOUT;
      message.responses = getResponse(RESPONSE_ID.R_LLM_TIMEOUT)(message);
      await next(message);
    } else {
      throw error;
    }
  }
};

export default llmResponseMiddleware;
