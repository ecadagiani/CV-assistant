import BPromise from 'bluebird';
import sanitizeHtml from 'sanitize-html';

import { RESPONSE_ID } from '#resources/constants/responseId.js';

import { RESPONSE_TYPE } from '../../../constants.ts';
import { getMessageId } from '../../../controllers/formatController/index.js';
import {
  checkSemanticCache,
  createPrompt,
  getKnowledges,
  parsePreviousMessagesForLLM,
  streamLlmResponse,
} from '../../../controllers/llmController/index.js';
import {
  getLlmLimiterForConversation,
  getModelFromLimiter,
  incrementModelCount,
} from '../../../controllers/llmController/limiter/index.js';
import {
  addResponseToSemanticCache,
  createSemanticCache,
} from '../../../controllers/llmController/semanticCache/index.js';
import { getResponse } from '../../../controllers/responsesController/responses/index.js';
import { getSetting } from '../../../controllers/settingController/index.js';
import { logError, logInfo } from '../../../utils/logger/index.ts';
import { handleError } from '../errorChat/index.js';

const llmResponseMiddleware = (socket, conversation) => (next) => async (message) => {
  if (message.responseId !== RESPONSE_ID.R_FALLBACK) {
    await next(message);
    return;
  }

  // check limiter
  const llmLimiter = await getLlmLimiterForConversation(conversation);
  const { model, modelSize } = await getModelFromLimiter(llmLimiter);
  if (!modelSize || !model) {
    await next(message);
    return;
  }

  const questionLanguage = message.detectedLanguage || message.language;
  const question = message.userMessage.content.text;

  // Prepare message
  message.responseId = RESPONSE_ID.R_LLM;
  message.responses = [];

  // Check semantic cache
  const {
    questionEmbedding,
    semanticCache,
    totalTokens: embeddingTokens,
  } = await checkSemanticCache(question, message._id);
  const semanticCacheResponse = (semanticCache?.responses || []).find((r) => r.language === questionLanguage);
  if (semanticCache && semanticCache.shouldUseCache && semanticCacheResponse) {
    // Response already exists in cache, and can be used. So, send it
    logInfo(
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
  const { knowledges } = await getKnowledges({ questionEmbedding });
  const prompt = await createPrompt(knowledges, question);
  const previousMessages = await parsePreviousMessagesForLLM(conversation, message);

  // Create stream
  const LLM_TIMEOUT = await getSetting('LLM_TIMEOUT');
  const streamGenerator = streamLlmResponse(prompt, question, conversation.user._id, previousMessages, { model });

  await incrementModelCount(llmLimiter, modelSize);

  try {
    // start the stream with a timeout
    logInfo({ conversationId: conversation._id, userId: conversation.user._id }, 'LLM Response - Start stream', {
      question,
    });
    await new BPromise((resolve, reject) => streamGenerator.next().then(resolve).catch(reject)).timeout(LLM_TIMEOUT);

    // add LLM message to responses
    message.responseId = RESPONSE_ID.R_LLM;
    message.model = model;
    message.modelSize = modelSize;
    message.generated = true;
    message.responses = [{ content: { isVerified: false, text: '' }, type: RESPONSE_TYPE.LLM_RESPONSE }];

    logInfo({ conversationId: conversation._id, userId: conversation.user._id }, 'LLM Response - Stream started');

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
              let createdSemanticCache;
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
            message.responses[0].content.text = cleanedResponse;
            message.markModified('responses');
            message.tokens = { completion: totalTokens, embedding: embeddingTokens };
            await message.save();
            break;
          }
        }
      } catch (err) {
        logError(
          { conversationId: conversation._id, userId: conversation.user._id },
          'LLM Response - Error in execStream',
          { error: err, question },
        );
        await handleError(err, [message], socket, conversation);
      }
    };
    execStream(); // execute the stream, without waiting for it to finish
  } catch (error) {
    if (error instanceof BPromise.TimeoutError) {
      logInfo({ conversationId: conversation._id, userId: conversation.user._id }, 'LLM Response - Timeout error', {
        question,
      });
      message.responseId = RESPONSE_ID.R_LLM_TIMEOUT;
      message.responses = getResponse(RESPONSE_ID.R_LLM_TIMEOUT)(message.language);
      await next(message);
    } else {
      throw error;
    }
  }
};

export default llmResponseMiddleware;
