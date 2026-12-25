import { createStore } from 'jotai';
import { describe, expect, it } from 'vitest';

import { INPUT_TYPE, USER_MESSAGE_TYPE } from 'src/constants';

import { storedQuestion } from '../../test/helpers/textMessages';
import { answerState } from './answer';
import { connectionPhaseState } from './connection';
import { EMPTY_CONVERSATION, undoableConversationState } from './conversation';
import { contactInputValueState, currentInputState, questionValueState } from './input';
import { messagesState } from './messages';
import { chooseNotice, currentNoticeState, showTextKeptNoticeAction } from './notices';

const QUIET = {
  charactersLeft: 256,
  connection: 'open',
  isDraftKept: false,
  isTextKept: false,
  undoableId: null,
} as const;

const EVERYTHING = {
  charactersLeft: 0,
  connection: 'open',
  isDraftKept: true,
  isTextKept: true,
  undoableId: 'conversation-1',
} as const;

const CANCELED_CONTACT = {
  ...storedQuestion('cancel', ''),
  content: { content: {}, language: 'en', type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL },
};

describe('chooseNotice', () => {
  it.each(['open', 'opening'] as const)(
    'should say nothing when all is well and the connection is %s',
    (connection) => {
      expect(chooseNotice({ ...QUIET, connection })).toBeNull();
    },
  );

  it.each(['failed', 'lost', 'slow'] as const)('should tell of the connection first when it is %s', (connection) => {
    expect(chooseNotice({ ...EVERYTHING, connection })).toStrictEqual({ type: connection });
  });

  it('should offer the undo before what follows the input', () => {
    expect(chooseNotice(EVERYTHING)).toStrictEqual({ conversationId: 'conversation-1', type: 'cleared' });
  });

  it('should tell of the draft before the text that waits', () => {
    expect(chooseNotice({ ...EVERYTHING, undoableId: null })).toStrictEqual({ type: 'draftKept' });
  });

  it('should tell of the text that waits before the characters left', () => {
    expect(chooseNotice({ ...EVERYTHING, isDraftKept: false, undoableId: null })).toStrictEqual({ type: 'textKept' });
  });

  it.each([
    [40, { charactersLeft: 40, type: 'charactersLeft' }],
    [41, null],
  ])('should count from the last 40 characters when %s are left', (charactersLeft, expected) => {
    expect(chooseNotice({ ...QUIET, charactersLeft })).toStrictEqual(expected);
  });
});

describe('currentNoticeState', () => {
  it('should say that the text is kept when the visitor sends it before the last answer', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(messagesState, [storedQuestion('q1', 'What does Alex do?')]);
    store.set(answerState, 'pending');
    store.set(questionValueState, { value: 'And before?' });

    store.set(showTextKeptNoticeAction);

    expect(store.get(currentNoticeState)).toStrictEqual({ type: 'textKept' });
  });

  it('should say nothing of the text when the visitor has not tried to send it', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(messagesState, [storedQuestion('q1', 'What does Alex do?')]);
    store.set(answerState, 'pending');

    store.set(questionValueState, { value: 'And before?' });

    expect(store.get(currentNoticeState)).toBeNull();
  });

  it.each([
    ['the answer came', 'none', 'And before?', [storedQuestion('q1', 'What does Alex do?')]],
    ['the visitor emptied the field', 'pending', '', [storedQuestion('q1', 'What does Alex do?')]],
    [
      'the visitor asked something else since',
      'pending',
      'And before?',
      [storedQuestion('q1', 'What does Alex do?'), storedQuestion('q2', 'What does Alex do?')],
    ],
  ] as const)('should no longer say that the text is kept when %s', (_case, answer, value, messages) => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(messagesState, [storedQuestion('q1', 'What does Alex do?')]);
    store.set(showTextKeptNoticeAction);

    store.set(answerState, answer);
    store.set(questionValueState, { value });
    store.set(messagesState, [...messages]);

    expect(store.get(currentNoticeState)).toBeNull();
  });

  it('should say nothing of the text when the contact form is open', () => {
    const store = createStore();
    store.set(messagesState, [storedQuestion('q1', 'What does Alex do?')]);
    store.set(answerState, 'pending');
    store.set(questionValueState, { value: 'And then?' });
    store.set(showTextKeptNoticeAction);

    store.set(currentInputState, { data: {}, type: INPUT_TYPE.CONTACT_SIMPLE });

    expect(store.get(currentNoticeState)).toBeNull();
  });

  it('should say that the draft is kept when the visitor cancels a contact form with something in it', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(contactInputValueState, { body: '', email: '', name: 'Sam' });

    store.set(messagesState, [CANCELED_CONTACT]);

    expect(store.get(currentNoticeState)).toStrictEqual({ type: 'draftKept' });
  });

  it('should say nothing when the canceled contact form was empty', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');

    store.set(messagesState, [CANCELED_CONTACT]);

    expect(store.get(currentNoticeState)).toBeNull();
  });

  it('should no longer say that the draft is kept when the visitor asks a question', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(contactInputValueState, { body: '', email: '', name: 'Sam' });

    store.set(messagesState, [CANCELED_CONTACT, storedQuestion('q1', 'What does Alex do?')]);

    expect(store.get(currentNoticeState)).toBeNull();
  });

  it('should say nothing of the draft when the contact form is open again', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(contactInputValueState, { body: '', email: '', name: 'Sam' });
    store.set(messagesState, [CANCELED_CONTACT]);

    store.set(currentInputState, { data: {}, type: INPUT_TYPE.CONTACT_SIMPLE });

    expect(store.get(currentNoticeState)).toBeNull();
  });

  it('should name the conversation that can come back when the visitor restarts', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');

    store.set(undoableConversationState, { ...EMPTY_CONVERSATION, id: 'conversation-1' });

    expect(store.get(currentNoticeState)).toStrictEqual({ conversationId: 'conversation-1', type: 'cleared' });
  });

  it('should count the characters left when the question is long', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');

    store.set(questionValueState, { value: 'a'.repeat(250) });

    expect(store.get(currentNoticeState)).toStrictEqual({ charactersLeft: 6, type: 'charactersLeft' });
  });

  it('should not count the characters of the question when the contact form is open', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(questionValueState, { value: 'a'.repeat(250) });

    store.set(currentInputState, { data: {}, type: INPUT_TYPE.CONTACT_SIMPLE });

    expect(store.get(currentNoticeState)).toBeNull();
  });
});
