/**
 * The language of an answer that comes once the visitor has asked something else. The page follows the last thing that
 * they did, so a late answer gives it nothing to follow: no `languageSource`.
 */
import type { ServerResponses } from '@cv-assistant/contract/payloads.ts';

import { describe, expect, it, vi } from 'vitest';

import { INTENTS } from '#resources/constants/intents.ts';

import type { Understanding } from './helpers/fakeDialogflow.ts';
import type { Visitor } from './helpers/visitor.ts';

import { USER_MESSAGE_TYPE } from '../../src/constants.ts';
import { rateLimiters } from '../../src/infra/rateLimiters.ts';
import { contentOf, nextEvent, nextReply } from './helpers/chatEvents.ts';
import { useChatServer } from './helpers/chatServer.ts';
import { useTestDatabase } from './helpers/database.ts';
import { streamChat } from './helpers/fakeChatProvider.ts';
import { detectDialogflowIntent, UNKNOWN_INTENT } from './helpers/fakeDialogflow.ts';
import { connectVisitor } from './helpers/visitor.ts';

useTestDatabase();
useChatServer();

const FRENCH_QUESTION = 'Quels sont les loisirs de Robin pendant le weekend ?';
const ENGLISH_QUESTION = 'What does Robin do on weekends?';

const HOBBIES: Understanding = { intent: { displayName: 'question.hobbies' }, parameters: null };
const FRENCH_PLEASE = changeLanguageTo('French');
const ENGLISH_PLEASE = changeLanguageTo('English');

function changeLanguageTo(name: string): Understanding {
  return { intent: { displayName: INTENTS.Q_CHANGE_LANGUAGE }, parameters: { language: { stringValue: name } } };
}

function languageOf(answer: ServerResponses | undefined) {
  return { language: answer?.language, languageSource: answer?.languageSource };
}

/** Sends a question that Dialogflow does not understand yet: it does when the test calls the function returned. */
async function askSlowly({ socket, userId }: Visitor, question: string) {
  const { promise, resolve: understand } = Promise.withResolvers<Understanding>();
  const callCount = detectDialogflowIntent.mock.calls.length;
  detectDialogflowIntent.mockReturnValueOnce(promise);
  // while the chat still works on the first question, it takes another one only after 6 seconds
  await rateLimiters.replyPerUser.memory.delete(userId);
  const message = { content: { text: question }, language: 'en', type: USER_MESSAGE_TYPE.DEFAULT };
  socket.emit('send_userMessage', message);
  await vi.waitFor(() => {
    expect(detectDialogflowIntent).toHaveBeenCalledTimes(callCount + 1);
  });
  return understand;
}

describe('a late answer', () => {
  it.each([
    ['wrote in French, then in English', FRENCH_QUESTION, UNKNOWN_INTENT, HOBBIES, undefined],
    ['asked for French, then for English', 'Speak French', FRENCH_PLEASE, ENGLISH_PLEASE, 'request'],
    ['asked for French, then something else in English', 'Speak French', FRENCH_PLEASE, HOBBIES, undefined],
  ])('should not change the page when the visitor %s', async (_case, firstQuestion, first, second, languageSource) => {
    const visitor = await connectVisitor({ language: 'en' });
    const understandFirst = await askSlowly(visitor, firstQuestion);
    const understandSecond = await askSlowly(visitor, ENGLISH_QUESTION);
    detectDialogflowIntent.mockResolvedValue(HOBBIES); // for the French question, tried a second time in French

    const lateAnswer = nextEvent(visitor.socket);
    understandFirst(first);
    expect(languageOf(await lateAnswer)).toStrictEqual({ language: 'fr', languageSource: undefined });

    const lastAnswer = nextEvent(visitor.socket);
    understandSecond(second);
    expect(languageOf(await lastAnswer)).toStrictEqual({ language: 'en', languageSource });
  });

  it.each([
    ['the LLM writes it', ['Robin ', 'navigue.'], { isVerified: false, text: 'Robin navigue.' }],
    ['it is an error', [], 'Une erreur est survenue.'],
  ])('should not change the page when %s', async (_case, texts, content) => {
    const visitor = await connectVisitor({ language: 'en' });
    const { promise: started, resolve: startWriting } = Promise.withResolvers<undefined>();
    streamChat.mockImplementation(async function* writeLate() {
      await started;
      for (const text of texts) yield { text, type: 'text' };
    });
    const understandFirst = await askSlowly(visitor, FRENCH_QUESTION);
    understandFirst(UNKNOWN_INTENT);
    await vi.waitFor(() => {
      expect(streamChat).toHaveBeenCalled();
    });
    const understandSecond = await askSlowly(visitor, ENGLISH_QUESTION);
    const lastAnswer = nextEvent(visitor.socket);
    understandSecond(HOBBIES);
    await lastAnswer;

    const lateReply = nextReply(visitor.socket);
    startWriting(undefined);
    const { answer, start } = await lateReply;

    expect(languageOf(start)).toStrictEqual({ language: 'fr', languageSource: undefined });
    expect(languageOf(answer)).toStrictEqual({ language: 'fr', languageSource: undefined });
    expect(answer.responses.map(contentOf)).toStrictEqual([content]);
  });
});
