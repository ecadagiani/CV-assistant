import type { QueryFilter } from 'mongoose';

import _ from 'lodash';

import { QUESTION_ID } from '#resources/constants/questionId.ts';
import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { getResponse } from '../../src/controllers/responsesController/responses/index.ts';
import type { ConversationDocument } from '../../src/models/conversation/index.ts';
import type { LlmLimiter } from '../../src/models/llmLimiter/index.ts';

import { selectRandomButtons, translateButtons } from '../../src/chat/middlewares/findButtons/index.ts';
import { INPUT_TYPE, RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../../src/constants.ts';
import {
  getLlmUserLimit,
  getModelFromLimiter,
  incrementModelCount,
} from '../../src/controllers/llmController/limiter/index.ts';
import LlmLimiterModel from '../../src/models/llmLimiter/index.ts';
import Message from '../../src/models/message/index.ts';
import SemanticCache from '../../src/models/semanticCache/index.ts';

export async function createMessage({
  conversation,
  date,
  payload,
  questionId,
  responseId,
  responsesFunction,
  userTextEn,
  userTextFr,
}: {
  conversation: ConversationDocument;
  date: Date;
  payload?: string | undefined;
  questionId: string;
  responseId: string;
  responsesFunction: ReturnType<typeof getResponse>;
  userTextEn: string;
  userTextFr: string;
}) {
  const computeTime = _.random(20, 100);
  const message = new Message({
    buttons: translateButtons(selectRandomButtons(3, {})),
    conversation: conversation._id,
    input: {
      type: INPUT_TYPE.DEFAULT,
    },
    language: conversation.language,
    questionId,
    receivedAt: new Date(date.getTime()),
    repliedAt: new Date(date.getTime() + computeTime),
    responseId,
    responses: responsesFunction({ language: conversation.language }),
    userMessage: {
      content: {
        payload,
        text: conversation.language === 'fr' ? userTextFr : userTextEn,
      },
      type: USER_MESSAGE_TYPE.DEFAULT,
    },
  });

  message.createdAt = date;
  message.updatedAt = date;

  await message.save();
  conversation.messages.push(message._id);
  conversation.updatedAt = date;
  await conversation.save();
  return message;
}

export async function createLLMMessage({
  conversation,
  date,
  responseText,
  userText,
}: {
  conversation: ConversationDocument;
  date: Date;
  responseText: string;
  userText: string;
}) {
  const ipAddress = conversation.ip?.address;
  // find llmLimiter by user or ipAdress
  // the casts: see getLlmLimiterForConversation, which this copies
  let llmLimiter = await LlmLimiterModel.findOne({
    $or: [{ user: conversation.user }, { ipAddress }],
  } as QueryFilter<LlmLimiter>);
  if (!llmLimiter) {
    const { largeModelLimit, slimModelLimit } = await getLlmUserLimit(date);
    llmLimiter = await LlmLimiterModel.create({
      createdAt: date, // set here: Mongoose ignores a change of createdAt on a saved document
      ipAddress,
      largeModelLimit,
      slimModelLimit,
      user: conversation.user,
    } as Partial<LlmLimiter>);
  }
  llmLimiter.updatedAt = date;

  const { model, modelSize } = await getModelFromLimiter(llmLimiter);
  if (!model) return;

  const semanticCache = new SemanticCache({
    model,
    modelSize,
    question: userText,
    responses: [{ language: conversation.language, response: responseText }],
  });
  /* eslint-disable @typescript-eslint/no-unsafe-class-instance-assignment -- Mongoose names the Date class NativeDate */
  semanticCache.createdAt = date;
  semanticCache.updatedAt = date;
  /* eslint-enable @typescript-eslint/no-unsafe-class-instance-assignment */
  await semanticCache.save();

  const computeTime = _.random(800, 5000);
  const message = new Message({
    buttons: translateButtons(selectRandomButtons(3, {})),
    conversation: conversation._id,
    detectedLanguage: conversation.language,
    generated: true,
    input: {
      type: INPUT_TYPE.DEFAULT,
    },
    intent: {
      displayName: 'Default Fallback Intent',
      isFallback: true,
    },
    language: conversation.language,
    model,
    modelSize,
    questionId: QUESTION_ID.Q_UNKNOWN,
    receivedAt: new Date(date.getTime()),
    repliedAt: new Date(date.getTime() + computeTime),
    responseId: RESPONSE_ID.R_LLM,
    responses: {
      content: {
        isVerified: false,
        text: responseText,
      },
      type: RESPONSE_TYPE.LLM_RESPONSE,
    },
    semanticCache: semanticCache._id,
    semanticCacheCreated: true,
    tokens: {
      completion: _.random(1100, 1500),
      embedding: _.random(9, 15),
    },
    userMessage: {
      content: {
        text: userText,
      },
      language: conversation.language,
      type: USER_MESSAGE_TYPE.DEFAULT,
    },
  });

  message.createdAt = date;
  message.updatedAt = date;
  await message.save();

  conversation.messages.push(message._id);
  conversation.updatedAt = date;
  await conversation.save();

  await incrementModelCount(llmLimiter, modelSize);
  llmLimiter.updatedAt = date;
  // keeps this date: dated today, a year of seeded answers would spend the global LLM limits of the current month
  await llmLimiter.save({ timestamps: false });

  return message;
}
