import { SUPPORTED_LANGUAGES } from '@cv-assistant/contract/constants.ts';
import { addMilliseconds, addSeconds } from 'date-fns';
import _ from 'lodash';

import type { ConversationDocument } from '../../src/models/conversation.ts';
import type { MessageContent } from './messages.ts';

import { INPUT_TYPE, MODEL_SIZE } from '../../src/constants.ts';
import { selectRandomButtons, translateButton } from '../../src/controllers/responsesController/buttons.ts';
import { getSettings } from '../../src/controllers/settingController/index.ts';
import { ConversationModel } from '../../src/models/conversation.ts';
import { LlmLimiterModel } from '../../src/models/llmLimiter.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import { SemanticCacheModel } from '../../src/models/semanticCache.ts';
import { UserModel } from '../../src/models/user.ts';
import { getLlmAnswer, getPreparedAnswers, getWelcome, LLM_ANSWER, LLM_QUESTION } from './messages.ts';

const SECONDS_BETWEEN_MESSAGES = 5;

/** Writes the chat of a new visitor on a past date. It calls neither Dialogflow, nor the LLM, nor Redis. */
export async function createRandomChat(date: Date): Promise<void> {
  const language = _.sample(SUPPORTED_LANGUAGES);
  const user = new UserModel({ createdAt: date });
  const conversation = new ConversationModel({
    createdAt: date,
    ip: { address: _.times(4, () => _.random(0, 255)).join('.'), city: 'Paris', country: 'FR', region: 'France' },
    language,
    user: user._id,
    userAgent: 'Mozilla/5.0',
  });
  user.conversations.push(conversation._id);

  const { limiter, semanticCaches } = await buildLlmUsage(conversation);
  const contents = [
    getWelcome(language),
    ...getPreparedAnswers(language),
    ...semanticCaches.map((semanticCache) => getLlmAnswer(semanticCache, language)),
  ];
  const messages = contents.map((content, index) =>
    buildMessage(content, conversation, addSeconds(date, index * SECONDS_BETWEEN_MESSAGES)),
  );
  conversation.messages = messages.map(({ _id }) => _id);

  await Promise.all([
    user.save(),
    conversation.save(),
    limiter.save(),
    MessageModel.bulkSave(messages),
    SemanticCacheModel.bulkSave(semanticCaches),
  ]);
}

/** What a random number of LLM answers leave: a semantic cache for each one, and the limiter that counts them. */
async function buildLlmUsage({ createdAt, ip, language, user }: ConversationDocument) {
  const settings = await getSettings(
    'LLM_LARGE_MODEL',
    'LLM_LARGE_MODEL_USER_LIMIT',
    'LLM_SLIM_MODEL',
    'LLM_SLIM_MODEL_USER_LIMIT',
  );
  const largeModelLimit = settings.LLM_LARGE_MODEL_USER_LIMIT;
  const slimModelLimit = settings.LLM_SLIM_MODEL_USER_LIMIT;
  const answerCount = _.random(0, largeModelLimit + slimModelLimit);
  // the slim model takes over once the quota of the large one is used
  const largeModelCount = Math.min(answerCount, largeModelLimit);
  const slimModelCount = answerCount - largeModelCount;

  const models = [
    ..._.times(largeModelCount, () => ({ model: settings.LLM_LARGE_MODEL, modelSize: MODEL_SIZE.LARGE })),
    ..._.times(slimModelCount, () => ({ model: settings.LLM_SLIM_MODEL, modelSize: MODEL_SIZE.SLIM })),
  ];
  return {
    limiter: new LlmLimiterModel({
      createdAt,
      ipAddress: ip?.address,
      largeModelCount,
      largeModelLimit,
      slimModelCount,
      slimModelLimit,
      user,
    }),
    semanticCaches: models.map(
      (model) =>
        new SemanticCacheModel({
          ...model,
          createdAt,
          question: LLM_QUESTION,
          responses: [{ language, response: LLM_ANSWER }],
        }),
    ),
  };
}

function buildMessage(
  { answerTimeMs, ...content }: MessageContent,
  { _id: conversation, language }: ConversationDocument,
  receivedAt: Date,
) {
  return new MessageModel({
    ...content,
    buttons: selectRandomButtons(3, {}).map(translateButton),
    conversation,
    createdAt: receivedAt,
    input: { type: INPUT_TYPE.DEFAULT },
    language,
    receivedAt,
    repliedAt: addMilliseconds(receivedAt, answerTimeMs),
  });
}
