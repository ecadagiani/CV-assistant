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

/** A question, and what Dialogflow understands of it. */
type Question = { text: string; understanding: Understanding };

const HOBBIES: Understanding = { intent: { displayName: 'question.hobbies' }, parameters: null };

const IN_FRENCH: Question = {
  text: 'Quels sont les loisirs de Robin pendant le weekend ?',
  understanding: UNKNOWN_INTENT, // Dialogflow gets it as English first
};
const IN_ENGLISH: Question = { text: 'What does Robin do on weekends?', understanding: HOBBIES };
const FRENCH_PLEASE: Question = { text: 'Speak French', understanding: changeLanguageTo('French') };
const ENGLISH_PLEASE: Question = { text: 'Speak English', understanding: changeLanguageTo('English') };

function changeLanguageTo(name: string): Understanding {
  return { intent: { displayName: INTENTS.Q_CHANGE_LANGUAGE }, parameters: { language: { stringValue: name } } };
}

function languageOf(answer: ServerResponses | undefined) {
  return { language: answer?.language, languageSource: answer?.languageSource };
}

/** Sends a question without waiting for its answer. */
async function sendQuestion({ socket, userId }: Visitor, { text }: Question) {
  // while the chat still works on a question, it takes another one only after 6 seconds
  await rateLimiters.replyPerUser.memory.delete(userId);
  socket.emit('send_userMessage', { content: { text }, language: 'en', type: USER_MESSAGE_TYPE.DEFAULT });
}

/** Sends a question whose answer waits. The function returned lets the chat answer, and gives that answer. */
async function askSlowly(visitor: Visitor, question: Question) {
  const dialogflow = Promise.withResolvers<Understanding>();
  const callCount = detectDialogflowIntent.mock.calls.length;
  detectDialogflowIntent.mockReturnValueOnce(dialogflow.promise);
  await sendQuestion(visitor, question);
  await vi.waitFor(() => {
    expect(detectDialogflowIntent).toHaveBeenCalledTimes(callCount + 1);
  });

  return () => {
    const answer = nextEvent(visitor.socket);
    dialogflow.resolve(question.understanding);
    return answer;
  };
}

describe('a late answer', () => {
  it.each([
    ['wrote in French, then in English', IN_FRENCH, IN_ENGLISH, undefined],
    ['asked for French, then for English', FRENCH_PLEASE, ENGLISH_PLEASE, 'request'],
    ['asked for French, then something else in English', FRENCH_PLEASE, IN_ENGLISH, undefined],
  ])('should not change the page when the visitor %s', async (_case, first, second, lastSource) => {
    const visitor = await connectVisitor({ language: 'en' });
    const answerFirst = await askSlowly(visitor, first);
    const answerSecond = await askSlowly(visitor, second);
    detectDialogflowIntent.mockResolvedValue(HOBBIES); // for the question in French, tried again as French

    const lateAnswer = await answerFirst();
    const lastAnswer = await answerSecond();

    expect(languageOf(lateAnswer)).toStrictEqual({ language: 'fr', languageSource: undefined });
    expect(languageOf(lastAnswer)).toStrictEqual({ language: 'en', languageSource: lastSource });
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
    await sendQuestion(visitor, IN_FRENCH);
    await vi.waitFor(() => {
      expect(streamChat).toHaveBeenCalled();
    });
    const answerSecond = await askSlowly(visitor, IN_ENGLISH);
    await answerSecond();

    const lateReply = nextReply(visitor.socket);
    startWriting(undefined);
    const { answer, start } = await lateReply;

    expect(languageOf(start)).toStrictEqual({ language: 'fr', languageSource: undefined });
    expect(languageOf(answer)).toStrictEqual({ language: 'fr', languageSource: undefined });
    expect(answer.responses.map(contentOf)).toStrictEqual([content]);
  });
});
