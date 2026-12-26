import { createStore } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import i18n, { chooseLanguage, followAnswerLanguage } from 'src/i18n';
import { emitSendUserMessage } from 'src/services/socket';
import { answerState } from 'src/store/answer';
import { connectionPhaseState } from 'src/store/connection';
import { messagesState, waitingMessageState } from 'src/store/messages';
import { isReadOnlyState } from 'src/store/urlFlags';

import { storedQuestion } from '../../../test/helpers/textMessages';
import { sendMessage, sendWaitingMessage } from './sendMessage';

vi.mock('src/services/socket');

const HELLO = { content: { text: 'Hello' }, language: 'en', type: 'DEFAULT' } as const;

const WAITING_MESSAGE = storedQuestion('waiting', 'Hello');

describe('sendMessage', () => {
  it('should send the message, show it and await its answer when the conversation is open', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');

    sendMessage(store, HELLO);

    expect(emitSendUserMessage).toHaveBeenCalledExactlyOnceWith(HELLO);
    expect(store.get(messagesState)).toMatchObject([{ content: HELLO, isOwn: true }]);
    expect(store.get(answerState)).toBe('pending');
  });

  it.each(['starting', 'joining', 'lost', 'failed'] as const)(
    'should keep the message for later when the connection is %s',
    (phase) => {
      const store = createStore();
      store.set(connectionPhaseState, phase);

      sendMessage(store, HELLO);

      expect(emitSendUserMessage).not.toHaveBeenCalled();
      expect(store.get(waitingMessageState)).toMatchObject({ content: HELLO });
    },
  );

  it('should keep only the last message when several wait', () => {
    const store = createStore();
    store.set(waitingMessageState, WAITING_MESSAGE);

    sendMessage(store, { ...HELLO, content: { text: 'Hello again' } });

    expect(store.get(waitingMessageState)).toMatchObject({ content: { content: { text: 'Hello again' } } });
  });

  it('should no longer await the answer to the last message, even before the new one leaves', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'lost');
    store.set(answerState, 'missing');

    sendMessage(store, HELLO);

    expect(store.get(answerState)).toBe('none');
  });

  it('should let its answer change the language of the page', () => {
    sendMessage(createStore(), HELLO);

    followAnswerLanguage('fr', 'detection');
    expect(i18n.language).toBe('fr');
  });

  it('should drop the message when the conversation is read-only', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(isReadOnlyState, true);

    sendMessage(store, HELLO);

    expect(emitSendUserMessage).not.toHaveBeenCalled();
    expect(store.get(waitingMessageState)).toBeNull();
  });
});

describe('sendWaitingMessage', () => {
  it('should send the message once when the conversation opens', () => {
    const store = createStore();
    store.set(waitingMessageState, WAITING_MESSAGE);
    store.set(connectionPhaseState, 'open');

    sendWaitingMessage(store);

    expect(emitSendUserMessage).toHaveBeenCalledExactlyOnceWith(HELLO);
    expect(store.get(waitingMessageState)).toBeNull();
    expect(store.get(messagesState)).toStrictEqual([WAITING_MESSAGE]);
  });

  it('should not let the answer change the language that the visitor chose while the message waited', () => {
    const store = createStore();
    sendMessage(store, HELLO);
    chooseLanguage('fr');
    store.set(connectionPhaseState, 'open');

    sendWaitingMessage(store);

    followAnswerLanguage('en', 'detection');
    expect(i18n.language).toBe('fr');
  });

  it('should send nothing when no message waits', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');

    sendWaitingMessage(store);

    expect(emitSendUserMessage).not.toHaveBeenCalled();
  });
});
