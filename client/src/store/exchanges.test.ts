import { createStore } from 'jotai';
import { describe, expect, it } from 'vitest';

import type { AnswerMessage, VisitorMessage } from './exchanges.ts';

import { SERVER_MESSAGES } from '../../test/helpers/serverPayloads.ts';
import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../constants/index.ts';
import { currentExchangeState, exchangesState, groupExchanges, isAsked, isLongExchange } from './exchanges.ts';
import { messagesState } from './messages.ts';

const DATE = new Date('2026-12-07T10:00:00.000Z');

const answer = (id: string, content = 'Hello'): AnswerMessage => ({
  content,
  date: DATE,
  id,
  isOwn: false,
  type: RESPONSE_TYPE.TEXT_RESPONSE,
});
const question = (id: string, type: 'DEFAULT' | 'INITIATE' = USER_MESSAGE_TYPE.DEFAULT): VisitorMessage => ({
  content: { type },
  date: DATE,
  id,
  isOwn: true,
  type: RESPONSE_TYPE.USER_MESSAGE,
});

describe('groupExchanges', () => {
  it('puts each answer under the question before it', () => {
    expect(
      groupExchanges([question('q1'), answer('a1'), answer('a2'), question('q2'), answer('b1')], false),
    ).toStrictEqual([
      { answers: [answer('a1'), answer('a2')], id: 'q1', question: question('q1') },
      { answers: [answer('b1')], id: 'q2', question: question('q2') },
    ]);
  });

  it('gives the greeting an exchange without a question, named by its first answer', () => {
    expect(groupExchanges([answer('a1'), answer('a2'), question('q1')], false)).toStrictEqual([
      { answers: [answer('a1'), answer('a2')], id: 'a1', question: null },
      { answers: [], id: 'q1', question: question('q1') },
    ]);
  });

  it('starts an exchange with the opening of a conversation that the server greets', () => {
    const opening = question('init', USER_MESSAGE_TYPE.INITIATE);

    expect(groupExchanges([question('q1'), opening, answer('a1')], false)).toStrictEqual([
      { answers: [], id: 'q1', question: question('q1') },
      { answers: [answer('a1')], id: 'init', question: opening },
    ]);
  });

  it.each([
    [false, ['visit1', 'q1', 'q2']],
    // the last visit before a question draws a line above it. The others would draw it above another line, or above nothing
    [true, ['visit1', 'q1', 'visit3', 'q2']],
  ])('leaves out the visits that the server did not answer (all the conversations shown: %s)', (showsAll, ids) => {
    const visit = (id: string) => question(id, USER_MESSAGE_TYPE.INITIATE);
    const messages = [visit('visit1'), answer('a1'), question('q1'), answer('a2')];
    messages.push(visit('visit2'), visit('visit3'), question('q2'), answer('a3'), visit('visit4'));

    expect(groupExchanges(messages, showsAll).map(({ id }) => id)).toStrictEqual(ids);
  });

  it('makes nothing of an empty conversation', () => {
    expect(groupExchanges([], false)).toStrictEqual([]);
  });
});

describe('the exchanges of the conversation', () => {
  it('leave out a message without content, and keep the last one at hand', () => {
    const store = createStore();
    expect(store.get(currentExchangeState)).toBeUndefined();

    store.set(messagesState, [question('q1'), answer('a1', ''), answer('a2'), question('q2')]);

    const last = { answers: [], id: 'q2', question: question('q2') };
    expect(store.get(exchangesState)).toStrictEqual([
      { answers: [answer('a2')], id: 'q1', question: question('q1') },
      last,
    ]);
    expect(store.get(currentExchangeState)).toStrictEqual(last);
  });
});

describe('isAsked', () => {
  it.each([
    ['a question', question('q1'), true],
    ['the opening of the page', question('q1', USER_MESSAGE_TYPE.INITIATE), false],
    ['a message stored without what the visitor sent', { ...question('q1'), content: {} }, false],
    ['no message', null, false],
  ])('tells whether the visitor asked for what follows %s', (_label, message, expected) => {
    expect(isAsked({ answers: [answer('a1')], id: 'q1', question: message })).toBe(expected);
  });
});

describe('isLongExchange', () => {
  it.each([
    ['EVENT', true],
    ['FILE', false],
    ['IMAGE', false],
    ['LLM_RESPONSE', false],
    ['SKILLS', true],
    ['TEXT_RESPONSE', false],
    ['TIMELINE', true],
  ] as const)('tells whether an exchange with an answer %s needs the height of the page: %s', (type, isLong) => {
    const layout = { ...SERVER_MESSAGES[type], date: DATE, isOwn: false } as AnswerMessage;

    expect(isLongExchange({ answers: [answer('a1'), layout], id: 'q1', question: question('q1') })).toBe(isLong);
  });

  it('says no without an exchange', () => {
    expect(isLongExchange(undefined)).toBe(false);
  });
});
