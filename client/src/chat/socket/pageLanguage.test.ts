/** The language of the page through a conversation: what the visitor chooses, what they write in, and the next visit. */
import { act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Language } from '@cv-assistant/contract/constants.ts';

import { fakeSocket } from '../../../test/helpers/fakeSocket.ts';
import {
  answerIds,
  ask,
  beReady,
  cutConnection,
  greet,
  historyQuestion,
  llmMessage,
  openGreetedConversation,
  serveConversation,
  textMessage,
} from '../../../test/helpers/openedConversation.ts';
import { getStore, resetStore } from '../../../test/helpers/store.tsx';
import { RESPONSE_TYPE } from '../../constants/index.ts';
import i18n, { chooseLanguage } from '../../i18n/index.ts';
import { postStart } from '../../services/api.ts';
import { messagesState } from '../../store/messages.ts';
import { leaveConversation, openConversation } from './conversation.ts';

vi.mock('../../services/api.ts');

const ANSWER = textMessage('q1_response0', 'Alex built robots.');

const receive = (payload: object) =>
  act(() => fakeSocket.receive('send_responses', { responses: [ANSWER], ...payload }));

const choose = (code: Language) => {
  act(() => {
    chooseLanguage(code);
  });
};

/** The languages in which the questions of the page were answered. */
const questionLanguages = () =>
  getStore()
    .get(messagesState)
    .flatMap((message) => (message.type === RESPONSE_TYPE.USER_MESSAGE ? [message.content.language] : []));

/** The language that the page opens in when it loads again, in a browser that asks for English. */
async function nextVisitLanguage(): Promise<string> {
  vi.resetModules();
  const nextPage = await import('../../i18n/index.ts');
  return nextPage.default.language;
}

beforeEach(() => {
  resetStore();
});

afterEach(leaveConversation);

describe('a language that the visitor chooses with the page', () => {
  it('is kept when the greeting comes in the one before', async () => {
    serveConversation('conversation-1');
    await act(() => openConversation(getStore()));
    await beReady();
    choose('fr');

    await receive({ language: 'en' });

    expect(i18n.language).toBe('fr');
  });

  it('is kept when the answer repeats the one that its question was sent in', async () => {
    await openGreetedConversation(getStore());
    ask('What does Alex do?');
    choose('fr');

    await receive({ language: 'en' });

    expect(i18n.language).toBe('fr');
    expect(questionLanguages()).toStrictEqual(['en']);
    expect(await nextVisitLanguage()).toBe('fr');
  });

  it('is kept when the question had not left yet', async () => {
    serveConversation('conversation-1');
    await act(() => openConversation(getStore()));
    ask('What does Alex do?');
    choose('fr');
    await beReady();
    await greet();
    expect(fakeSocket.emittedPayloads('send_userMessage')).toMatchObject([{ language: 'en' }]);

    await receive({ language: 'en' });

    expect(i18n.language).toBe('fr');
  });

  it.each([
    ['wrote in', 'Que fait Alex ?', 'detection'],
    ['asked for', 'Speak French', 'request'],
  ])('is kept when the visitor %s the other one before', async (_case, text, languageSource) => {
    await openGreetedConversation(getStore());
    ask(text);
    choose('en');

    await receive({ language: 'fr', languageSource });

    expect(i18n.language).toBe('en');
    expect(questionLanguages()).toStrictEqual(['fr']);
    expect(await nextVisitLanguage()).toBe('en');
  });

  it('is kept when it comes during the stream of an answer', async () => {
    await openGreetedConversation(getStore());
    ask('Que fait Alex ?');
    const detected = { language: 'fr', languageSource: 'detection' };
    await receive({ ...detected, keepWaiting: true, responses: [llmMessage(ANSWER.id, '')] });
    expect(i18n.language).toBe('fr');
    choose('en');

    await receive({ ...detected, completesResponseId: ANSWER.id, responses: [llmMessage(ANSWER.id, 'Des robots.')] });

    expect(i18n.language).toBe('en');
    expect(questionLanguages()).toStrictEqual(['fr']);
  });

  it('is kept when a late answer comes after another question', async () => {
    await openGreetedConversation(getStore());
    ask('What does Alex do?');
    choose('fr');
    ask('Que fait Alex ?');

    await receive({ language: 'en' });
    expect(i18n.language).toBe('fr');

    await receive({ language: 'fr', responses: [textMessage('q2_response0', 'Des robots.')] });
    expect(i18n.language).toBe('fr');
    expect(questionLanguages().at(-1)).toBe('fr');
  });
});

describe('a language that the visitor asks for in the chat', () => {
  it('is the one of the page, in this visit and in the next one, whatever they chose before', async () => {
    choose('en');
    await openGreetedConversation(getStore());
    ask('Speak French');

    await receive({ language: 'fr', languageSource: 'request' });

    expect(i18n.language).toBe('fr');
    expect(await nextVisitLanguage()).toBe('fr');
  });

  it('is kept for the next visit even when the page already had it', async () => {
    choose('fr');
    await openGreetedConversation(getStore());
    ask('What does Alex do?');
    await receive({ language: 'en', languageSource: 'detection' });
    ask('Speak English');

    await receive({ language: 'en', languageSource: 'request' });

    expect(i18n.language).toBe('en');
    expect(await nextVisitLanguage()).toBe('en');
  });

  it('is the last one of two, when the first answer crosses the second request', async () => {
    await openGreetedConversation(getStore());
    ask('Speak French');
    ask('Speak English');

    await receive({ language: 'fr', languageSource: 'request' });
    await receive({ language: 'en', languageSource: 'request', responses: [textMessage('q2_response0', 'Done.')] });

    expect(i18n.language).toBe('en');
    expect(await nextVisitLanguage()).toBe('en');
  });
});

describe('a language that the visitor only writes in', () => {
  it.each([
    ['of their browser', undefined],
    ['that they chose', 'en'],
  ] as const)('is the one of the page for this visit: the next one opens in the one %s', async (_case, choice) => {
    if (choice) choose(choice);
    await openGreetedConversation(getStore());
    ask('Que fait Alex ?');

    await receive({ language: 'fr', languageSource: 'detection' });

    expect(i18n.language).toBe('fr');
    expect(questionLanguages()).toStrictEqual(['fr']);
    expect(await nextVisitLanguage()).toBe('en');
  });

  it('changes nothing when the page does not have it', async () => {
    choose('fr');
    await openGreetedConversation(getStore());
    ask('Was macht Alex?');

    await receive({ language: 'de', languageSource: 'detection' });

    expect(i18n.language).toBe('fr');
  });
});

describe('an answer whose connection is lost', () => {
  const serveAnswer = (languageSource: string) => {
    vi.mocked(postStart).mockResolvedValue({
      conversationId: 'conversation-1',
      language: 'fr',
      languageSource,
      responses: [historyQuestion('Speak French'), ANSWER],
      userId: 'user-1',
    });
  };

  it('still gives its language to the page', async () => {
    await openGreetedConversation(getStore());
    ask('Speak French');
    cutConnection();
    serveAnswer('request');

    await beReady();

    await expect.poll(() => i18n.language).toBe('fr');
    expect(questionLanguages()).toStrictEqual(['fr']);
    expect(await nextVisitLanguage()).toBe('fr');
  });

  it('leaves the one that the visitor chose while it was lost', async () => {
    await openGreetedConversation(getStore());
    ask('Speak French');
    cutConnection();
    choose('en');
    serveAnswer('request');

    await beReady();

    await expect.poll(answerIds).toContain(ANSWER.id);
    expect(i18n.language).toBe('en');
  });

  it('leaves the one that a visitor who comes back finds, even when they ask before their history comes', async () => {
    serveAnswer('request');

    const opening = openConversation(getStore());
    ask('What does Alex do?');
    await act(() => opening);
    await beReady();
    await greet();

    expect(i18n.language).toBe('en');
  });
});
