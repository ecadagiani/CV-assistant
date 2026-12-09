import _ from 'lodash';

import { PAYLOADS } from '#resources/constants/payloads.ts';
import { QUESTION_ID } from '#resources/constants/questionId.ts';
import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { UserDocument } from '../../src/models/user/index.ts';

import { selectRandomButtons } from '../../src/chat/middlewares/findButtons/index.ts';
import { INPUT_TYPE, USER_MESSAGE_TYPE } from '../../src/constants.ts';
import { getResponse } from '../../src/controllers/responsesController/responses/index.ts';
import { getSettings } from '../../src/controllers/settingController/index.ts';
import Conversation from '../../src/models/conversation/index.ts';
import Message from '../../src/models/message/index.ts';
import User from '../../src/models/user/index.ts';
import { createLLMMessage, createMessage } from './messages.ts';

async function createRandomUser(date: Date) {
  const user = new User();
  user.createdAt = date;
  user.updatedAt = date;
  await user.save();
  return user;
}

async function createRandomConversation(user: UserDocument, date: Date) {
  const conversation = new Conversation({
    ip: {
      address: _.times(4, () => Math.floor(Math.random() * 256)).join('.'),
      city: 'Paris',
      country: 'FR',
      region: 'France',
    },
    language: Math.random() < 0.5 ? 'en' : 'fr',
    user: user._id,
    userAgent: 'Mozilla/5.0',
  });
  conversation.createdAt = date;
  conversation.updatedAt = date;
  await conversation.save();
  user.conversations.push(conversation._id);
  await user.save();
  return conversation;
}

export async function createRandomChat(date: Date) {
  const { LLM_LARGE_MODEL_USER_LIMIT, LLM_SLIM_MODEL_USER_LIMIT } = await getSettings(
    'LLM_LARGE_MODEL_USER_LIMIT',
    'LLM_SLIM_MODEL_USER_LIMIT',
  );
  const numMessages = _.random(2, 6);
  const numLLMMessages = _.random(0, LLM_LARGE_MODEL_USER_LIMIT + LLM_SLIM_MODEL_USER_LIMIT);
  const user = await createRandomUser(date);
  const conversation = await createRandomConversation(user, date);

  const initiateMessage = new Message({
    buttons: selectRandomButtons(3, {}),
    conversation: conversation._id,
    input: {
      type: INPUT_TYPE.DEFAULT,
    },
    language: conversation.language,
    questionId: QUESTION_ID.Q_INITIATE,
    receivedAt: new Date(),
    repliedAt: new Date(Date.now() + 20),
    responseId: RESPONSE_ID.R_FIRST_WELCOME,
    responses: getResponse(RESPONSE_ID.R_FIRST_WELCOME)({ language: conversation.language }),
    userMessage: {
      type: USER_MESSAGE_TYPE.INITIATE,
    },
  });
  initiateMessage.createdAt = date;
  initiateMessage.updatedAt = date;
  await initiateMessage.save();
  conversation.messages.push(initiateMessage._id);
  await conversation.save();

  const messages = [
    {
      payload: PAYLOADS.HOBBIES,
      questionId: QUESTION_ID.Q_HOBBIES,
      responseId: RESPONSE_ID.R_HOBBIES,
      responsesFunction: getResponse(RESPONSE_ID.R_HOBBIES),
      userTextEn: 'What are your hobbies?',
      userTextFr: 'Quels sont vos loisirs ?',
    },
    {
      payload: PAYLOADS.SUMMARY,
      questionId: QUESTION_ID.Q_SUMMARY,
      responseId: RESPONSE_ID.R_SUMMARY,
      responsesFunction: getResponse(RESPONSE_ID.R_SUMMARY),
      userTextEn: 'Can you give me a summary?',
      userTextFr: 'Pouvez-vous me donner un résumé ?',
    },
    {
      payload: PAYLOADS.ALL_POSSIBILITIES,
      questionId: QUESTION_ID.Q_ALL_POSSIBILITIES,
      responseId: RESPONSE_ID.R_ALL_POSSIBILITIES,
      responsesFunction: getResponse(RESPONSE_ID.R_ALL_POSSIBILITIES),
      userTextEn: 'What are all the possibilities?',
      userTextFr: 'Quelles sont toutes les possibilités ?',
    },
    {
      payload: PAYLOADS.WORKING_CONDITIONS,
      questionId: QUESTION_ID.Q_WORKING_CONDITIONS,
      responseId: RESPONSE_ID.R_WORKING_CONDITIONS,
      responsesFunction: getResponse(RESPONSE_ID.R_WORKING_CONDITIONS),
      userTextEn: 'What are the working conditions?',
      userTextFr: 'Quelles sont les conditions de travail ?',
    },
    {
      questionId: QUESTION_ID.Q_TIMELINE,
      responseId: RESPONSE_ID.R_TIMELINE,
      responsesFunction: getResponse(RESPONSE_ID.R_TIMELINE),
      userTextEn: 'Can you show me the timeline?',
      userTextFr: 'Pouvez-vous me montrer la chronologie ?',
    },
    {
      payload: PAYLOADS.SKILLS,
      questionId: QUESTION_ID.Q_SKILLS,
      responseId: RESPONSE_ID.R_SKILLS,
      responsesFunction: getResponse(RESPONSE_ID.R_SKILLS),
      userTextEn: 'What are your skills?',
      userTextFr: 'Quelles sont vos compétences ?',
    },
    {
      payload: PAYLOADS.WHO_IS_EDEN,
      questionId: QUESTION_ID.Q_WHO_ARE_YOU,
      responseId: RESPONSE_ID.R_WHO_ARE_YOU,
      responsesFunction: getResponse(RESPONSE_ID.R_WHO_ARE_YOU),
      userTextEn: 'Who are you?',
      userTextFr: 'Qui êtes-vous ?',
    },
    {
      questionId: QUESTION_ID.Q_WELCOME,
      responseId: RESPONSE_ID.R_HELLO,
      responsesFunction: getResponse(RESPONSE_ID.R_HELLO),
      userTextEn: 'Hello',
      userTextFr: 'Bonjour',
    },
  ];

  for (let i = 0; i < numMessages; i++) {
    const randomMessage = _.sample(messages);
    if (!randomMessage) throw new TypeError('No message to pick from');
    const randomTimeIncrement = Math.floor(Math.random() * 3000) + 2000; // Random time increment between 2sec to 5sec
    const messageDate = new Date(date.getTime() + randomTimeIncrement * (i + 1));

    await createMessage({
      conversation,
      date: messageDate,
      payload: randomMessage.payload,
      questionId: randomMessage.questionId,
      responseId: randomMessage.responseId,
      responsesFunction: randomMessage.responsesFunction,
      userTextEn: randomMessage.userTextEn,
      userTextFr: randomMessage.userTextFr,
    });
  }

  // Randomly add 0 to 3 LLM messages
  for (let j = 0; j < numLLMMessages; j++) {
    const randomTimeIncrement = Math.floor(Math.random() * 3000) + 2000; // Random time increment between 2sec to 5sec
    const messageDate = new Date(date.getTime() + randomTimeIncrement * (numMessages + j + 1));

    await createLLMMessage({
      conversation,
      date: messageDate,
      responseText: 'llm response',
      userText: 'Random user question',
    });
  }

  conversation.updatedAt = date;
  await conversation.save();

  console.log(`Created ${String(numMessages + numLLMMessages)} messages on ${date.toISOString()}`);
}
