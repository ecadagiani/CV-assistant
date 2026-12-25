import type { Language } from '@cv-assistant/contract/constants.ts';

import _ from 'lodash';

import { PAYLOADS } from '#resources/constants/payloads.ts';
import { QUESTION_ID } from '#resources/constants/questionId.ts';
import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { Message } from '../../src/models/message/index.ts';
import type { SemanticCacheDocument } from '../../src/models/semanticCache.ts';

import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../../src/constants.ts';
import { buildPreparedAnswer } from '../../src/controllers/responsesController/preparedAnswer.ts';

/** What a message does not share with the others of its chat. */
export type MessageContent = { answerTimeMs: number } & Partial<Message>;

export const LLM_QUESTION = 'Random user question';
export const LLM_ANSWER = 'llm response';

const PREPARED_QUESTIONS = [
  {
    payload: PAYLOADS.DEGREE,
    questionId: QUESTION_ID.Q_DEGREE,
    responseId: RESPONSE_ID.R_DEGREE,
    text: { en: 'What are your degrees?', fr: 'Quels sont vos diplômes ?' },
  },
  {
    payload: PAYLOADS.SUMMARY,
    questionId: QUESTION_ID.Q_SUMMARY,
    responseId: RESPONSE_ID.R_SUMMARY,
    text: { en: 'Can you give me a summary?', fr: 'Pouvez-vous me donner un résumé ?' },
  },
  {
    payload: PAYLOADS.ALL_POSSIBILITIES,
    questionId: QUESTION_ID.Q_ALL_POSSIBILITIES,
    responseId: RESPONSE_ID.R_ALL_POSSIBILITIES,
    text: { en: 'What are all the possibilities?', fr: 'Quelles sont toutes les possibilités ?' },
  },
  {
    payload: PAYLOADS.PRICING,
    questionId: QUESTION_ID.Q_PRICE,
    responseId: RESPONSE_ID.R_PRICE,
    text: { en: 'What are your rates?', fr: 'Quels sont vos tarifs ?' },
  },
  {
    payload: PAYLOADS.SKILLS,
    questionId: QUESTION_ID.Q_SKILLS,
    responseId: RESPONSE_ID.R_SKILLS,
    text: { en: 'What are your skills?', fr: 'Quelles sont vos compétences ?' },
  },
  {
    questionId: QUESTION_ID.Q_TIMELINE,
    responseId: RESPONSE_ID.R_TIMELINE,
    text: { en: 'Can you show me the timeline?', fr: 'Pouvez-vous me montrer la chronologie ?' },
  },
  {
    questionId: QUESTION_ID.Q_WELCOME,
    responseId: RESPONSE_ID.R_HELLO,
    text: { en: 'Hello', fr: 'Bonjour' },
  },
];

export function getWelcome(language: Language): MessageContent {
  return {
    answerTimeMs: 20,
    questionId: QUESTION_ID.Q_INITIATE,
    responseId: RESPONSE_ID.R_FIRST_WELCOME,
    responses: buildPreparedAnswer(RESPONSE_ID.R_FIRST_WELCOME, { language }),
    userMessage: { type: USER_MESSAGE_TYPE.INITIATE },
  };
}

export function getPreparedAnswers(language: Language): MessageContent[] {
  const questions = _.sampleSize(PREPARED_QUESTIONS, _.random(2, 6));
  return questions.map(({ payload, questionId, responseId, text }) => ({
    answerTimeMs: _.random(20, 100),
    questionId,
    responseId,
    responses: buildPreparedAnswer(responseId, { language }),
    userMessage: { content: { payload, text: text[language] }, type: USER_MESSAGE_TYPE.DEFAULT },
  }));
}

/** An answer that the LLM has just written, and that this semantic cache keeps. */
export function getLlmAnswer(semanticCache: SemanticCacheDocument, language: Language): MessageContent {
  return {
    answerTimeMs: _.random(800, 5000),
    detectedLanguage: language,
    generated: true,
    intent: { displayName: 'Default Fallback Intent', isFallback: true },
    model: semanticCache.model,
    modelSize: semanticCache.modelSize,
    questionId: QUESTION_ID.Q_UNKNOWN,
    responseId: RESPONSE_ID.R_LLM,
    responses: [{ content: { isVerified: false, text: LLM_ANSWER }, type: RESPONSE_TYPE.LLM_RESPONSE }],
    semanticCache: semanticCache._id,
    semanticCacheCreated: true,
    tokens: { completion: _.random(1100, 1500), embedding: _.random(9, 15) },
    userMessage: { content: { text: LLM_QUESTION }, language, type: USER_MESSAGE_TYPE.DEFAULT },
  };
}
