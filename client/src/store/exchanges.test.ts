import { createStore } from 'jotai';
import { describe, expect, it } from 'vitest';

import { USER_MESSAGE_TYPE } from 'src/constants';

import type { AnswerMessage, VisitorMessage } from './exchanges';

import { storedQuestion, storedText } from '../../test/helpers/textMessages';
import {
  currentExchangeState,
  exchangesState,
  groupExchanges,
  hasLayoutAnswer,
  isAsked,
  isConversationStart,
} from './exchanges';
import { messagesState } from './messages';
import { showAllConversationsState } from './urlFlags';

/** The opening of a conversation, which the server stores at each visit. */
const opening = (id: string): VisitorMessage => ({
  ...storedQuestion(id, ''),
  content: { type: USER_MESSAGE_TYPE.INITIATE },
});

describe('groupExchanges', () => {
  it('should put each answer under the question before it', () => {
    const messages = [
      storedQuestion('q1', 'What does Alex do?'),
      storedText('a1', 'One'),
      storedText('a2', 'Two'),
      storedQuestion('q2', 'What does Alex do?'),
    ];

    expect(groupExchanges(messages)).toStrictEqual([
      {
        answers: [storedText('a1', 'One'), storedText('a2', 'Two')],
        id: 'q1',
        question: storedQuestion('q1', 'What does Alex do?'),
      },
      { answers: [], id: 'q2', question: storedQuestion('q2', 'What does Alex do?') },
    ]);
  });

  it('should have no question and the id of the first answer when nothing comes before the greeting', () => {
    expect(groupExchanges([storedText('a1', 'Hello'), storedText('a2', 'Ask me')])).toStrictEqual([
      { answers: [storedText('a1', 'Hello'), storedText('a2', 'Ask me')], id: 'a1', question: null },
    ]);
  });
});

describe('exchangesState', () => {
  const HISTORY = [
    opening('greeted-visit'),
    storedText('greeting', 'Hello'),
    storedQuestion('q1', 'What does Alex do?'),
    storedText('a1', 'One'),
    opening('second-visit'),
    opening('third-visit'),
    storedQuestion('q2', 'What does Alex do?'),
    storedText('a2', 'Two'),
    opening('last-visit'),
  ];

  it('should leave out the visits that nothing answered', () => {
    const store = createStore();
    store.set(messagesState, HISTORY);

    expect(store.get(exchangesState).map(({ id }) => id)).toStrictEqual(['greeted-visit', 'q1', 'q2']);
  });

  it('should keep the visit right before a question when the page shows every conversation', () => {
    const store = createStore();
    store.set(messagesState, HISTORY);
    store.set(showAllConversationsState, true);

    expect(store.get(exchangesState).map(({ id }) => id)).toStrictEqual(['greeted-visit', 'q1', 'third-visit', 'q2']);
  });
});

describe('currentExchangeState', () => {
  it('should give the last exchange', () => {
    const store = createStore();
    store.set(messagesState, [
      storedQuestion('q1', 'What does Alex do?'),
      storedText('a1', 'One'),
      storedQuestion('q2', 'What does Alex do?'),
    ]);

    expect(store.get(currentExchangeState)).toStrictEqual({
      answers: [],
      id: 'q2',
      question: storedQuestion('q2', 'What does Alex do?'),
    });
  });

  it('should be undefined when the conversation is empty', () => {
    expect(createStore().get(currentExchangeState)).toBeUndefined();
  });
});

describe('isAsked', () => {
  it.each([
    [true, 'a question', storedQuestion('q1', 'What does Alex do?')],
    [false, 'the opening of a conversation', opening('visit')],
    [false, 'a message stored without its type', { ...storedQuestion('q1', 'What does Alex do?'), content: {} }],
    [false, 'nothing', null],
  ])('should be %s when the answers follow %s', (expected, _message, visitorMessage) => {
    expect(isAsked({ answers: [], id: 'exchange', question: visitorMessage })).toBe(expected);
  });
});

describe('isConversationStart', () => {
  it.each([
    [true, 'the opening of a conversation', opening('visit')],
    [false, 'a question', storedQuestion('q1', 'What does Alex do?')],
    [false, 'nothing', null],
  ])('should be %s when the answers follow %s', (expected, _message, visitorMessage) => {
    expect(isConversationStart({ answers: [], id: 'exchange', question: visitorMessage })).toBe(expected);
  });
});

describe('hasLayoutAnswer', () => {
  it.each([
    [true, 'EVENT'],
    [true, 'SKILLS'],
    [true, 'TIMELINE'],
    [false, 'FILE'],
    [false, 'IMAGE'],
    [false, 'LLM_RESPONSE'],
    [false, 'TEXT_RESPONSE'],
    [false, 'TEXT_WITH_IMAGE'],
    [false, 'UNREADABLE'],
  ] as const)('should be %s when one of the answers is of type %s', (expected, type) => {
    // a cast, because the content of the answer does not matter
    const answer = { date: new Date('2026-12-07T10:00:00.000Z'), id: 'a2', isOwn: false, type } as AnswerMessage;
    const exchange = {
      answers: [storedText('a1', 'Here it is'), answer],
      id: 'q1',
      question: storedQuestion('q1', 'What does Alex do?'),
    };

    expect(hasLayoutAnswer(exchange)).toBe(expected);
  });

  it('should be false when the conversation is empty', () => {
    expect(hasLayoutAnswer(undefined)).toBe(false);
  });
});
