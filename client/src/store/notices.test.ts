import { createStore } from 'jotai';
import { beforeEach, describe, expect, it } from 'vitest';

import type { UserMessage } from '@cv-assistant/contract/payloads.ts';

import { INPUT_TYPE, RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../constants/index.ts';
import { answerState } from './chat.ts';
import { connectionPhaseState } from './connection.ts';
import { EMPTY_CONVERSATION, undoableConversationState } from './conversation.ts';
import { contactInputValueState, defaultInputValueState, inputTypeState } from './input.ts';
import { addMessageState } from './messages.ts';
import { currentNotice, currentNoticeState, keepTextState } from './notices.ts';

const QUIET = {
  charactersLeft: 256,
  connection: 'open',
  isDraftKept: false,
  isTextKept: false,
  undoableId: null,
} as const;
const EVERYTHING = {
  charactersLeft: 0,
  connection: 'lost',
  isDraftKept: true,
  isTextKept: true,
  undoableId: 'conversation-1',
} as const;

describe('currentNotice', () => {
  it('has nothing to say in a quiet conversation, nor while one opens', () => {
    expect(currentNotice(QUIET)).toBeNull();
    expect(currentNotice({ ...QUIET, connection: 'opening' })).toBeNull();
  });

  it('chooses the connection, then the undo, the draft, the text kept, and the characters left', () => {
    expect(currentNotice(EVERYTHING)).toStrictEqual({ type: 'lost' });
    expect(currentNotice({ ...EVERYTHING, connection: 'failed' })).toStrictEqual({ type: 'failed' });
    expect(currentNotice({ ...EVERYTHING, connection: 'slow' })).toStrictEqual({ type: 'slow' });

    const connected = { ...EVERYTHING, connection: 'open' } as const;
    expect(currentNotice(connected)).toStrictEqual({ conversationId: 'conversation-1', type: 'cleared' });
    expect(currentNotice({ ...connected, undoableId: null })).toStrictEqual({ type: 'draftKept' });
    expect(currentNotice({ ...connected, isDraftKept: false, undoableId: null })).toStrictEqual({ type: 'textKept' });
  });

  it('counts the characters from the last 40', () => {
    expect(currentNotice({ ...QUIET, charactersLeft: 41 })).toBeNull();
    expect(currentNotice({ ...QUIET, charactersLeft: 40 })).toStrictEqual({
      charactersLeft: 40,
      type: 'charactersLeft',
    });
  });
});

describe('currentNoticeState', () => {
  let store = createStore();

  const send = (id: string, content: UserMessage) => {
    store.set(addMessageState, {
      content,
      date: new Date('2026-12-07T10:00:00.000Z'),
      id,
      isOwn: true,
      type: RESPONSE_TYPE.USER_MESSAGE,
    });
  };
  const ask = (id: string) => {
    send(id, { content: { text: 'What does Alex do?' }, language: 'en', type: USER_MESSAGE_TYPE.DEFAULT });
  };
  const noticeType = () => store.get(currentNoticeState)?.type;

  beforeEach(() => {
    store = createStore();
    store.set(connectionPhaseState, 'open');
  });

  it('says that the text is kept until its answer comes, or until the field is empty', () => {
    ask('question-1');
    store.set(answerState, 'pending');
    store.set(defaultInputValueState, { value: 'And before?' });
    expect(noticeType()).toBeUndefined();

    store.set(keepTextState);
    expect(noticeType()).toBe('textKept');
    store.set(defaultInputValueState, { value: '' });
    expect(noticeType()).toBeUndefined();
    store.set(defaultInputValueState, { value: 'And before?' });

    store.set(answerState, 'none');
    expect(noticeType()).toBeUndefined();

    // the next answer has its own refusal
    ask('question-2');
    store.set(answerState, 'pending');
    expect(noticeType()).toBeUndefined();
  });

  it('says that the draft of the contact form is kept, from its cancellation to the next question', () => {
    store.set(inputTypeState, { data: {}, type: INPUT_TYPE.CONTACT_SIMPLE });
    store.set(contactInputValueState, { body: '', email: '', name: 'Sam' });
    expect(noticeType()).toBeUndefined();

    send('cancel-1', { content: {}, language: 'en', type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL });
    store.set(inputTypeState, { data: {}, type: INPUT_TYPE.DEFAULT });
    expect(noticeType()).toBe('draftKept');

    store.set(inputTypeState, { data: {}, type: INPUT_TYPE.CONTACT_SIMPLE });
    expect(noticeType()).toBeUndefined();
    store.set(inputTypeState, { data: {}, type: INPUT_TYPE.DEFAULT });

    ask('question-1');
    expect(noticeType()).toBeUndefined();
  });

  it('says nothing of a form that was cancelled empty', () => {
    store.set(contactInputValueState, { body: '  ', email: '', name: '' });
    send('cancel-1', { content: {}, language: 'en', type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL });

    expect(noticeType()).toBeUndefined();
  });

  it('names the conversation that can come back: a second restart is another notice', () => {
    store.set(undoableConversationState, { ...EMPTY_CONVERSATION, id: 'conversation-1' });
    expect(store.get(currentNoticeState)).toStrictEqual({ conversationId: 'conversation-1', type: 'cleared' });
  });

  it('does not count the characters of the question under the contact form', () => {
    store.set(defaultInputValueState, { value: 'a'.repeat(250) });
    expect(store.get(currentNoticeState)).toStrictEqual({ charactersLeft: 6, type: 'charactersLeft' });

    store.set(inputTypeState, { data: {}, type: INPUT_TYPE.CONTACT_SIMPLE });
    expect(noticeType()).toBeUndefined();
  });
});
