import { act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ask,
  beReady,
  cutConnection,
  greet,
  openGreetedConversation,
  sentTexts,
  serveConversation,
} from '../../../test/helpers/openedConversation.ts';
import { getStore, getStoreValue, resetStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { answerState, incognitoState, isChatLoaderVisibleState } from '../../store/chat.ts';
import { isAnswerMissingState } from '../../store/delivery.ts';
import { exchangesState } from '../../store/exchanges.ts';
import { waitingMessageState } from '../../store/messages.ts';
import { leaveConversation, openConversation } from './conversation.ts';

vi.mock('../../services/api.ts');

/** The exchanges on the page: the text of each question, or null, then how many answers follow it. */
const exchanges = () =>
  getStore()
    .get(exchangesState)
    .map(({ answers, question }) => [
      question && 'content' in question.content && question.content.content,
      answers.length,
    ]);

beforeEach(() => {
  resetStore();
});

afterEach(leaveConversation);

describe('sendMessage', () => {
  it('sends at once in an open conversation, then waits for the answer', async () => {
    await openGreetedConversation(getStore());

    ask('What does Alex do?');

    expect(sentTexts()).toStrictEqual(['What does Alex do?']);
    expect(exchanges()).toStrictEqual([
      [null, 1],
      [{ text: 'What does Alex do?' }, 0],
    ]);
    expect(getStoreValue(answerState)).toBe('pending');
    expect(getStoreValue(isChatLoaderVisibleState)).toBe(true);
  });

  it('keeps a question asked before the server answers, and sends it once, after the greeting', async () => {
    ask('What does Alex do?');
    expect(exchanges()).toStrictEqual([[{ text: 'What does Alex do?' }, 0]]);
    expect(getStoreValue(isChatLoaderVisibleState)).toBe(true);

    serveConversation('conversation-1');
    await act(() => openConversation(getStore()));
    await beReady();
    expect(sentTexts()).toStrictEqual([]);

    await greet();

    expect(sentTexts()).toStrictEqual(['What does Alex do?']);
    expect(exchanges()).toStrictEqual([
      [null, 1],
      [{ text: 'What does Alex do?' }, 0],
    ]);
  });

  it('keeps a question asked while the connection is lost, and sends it once it is back', async () => {
    await openGreetedConversation(getStore());
    cutConnection();

    ask('What does Alex do?');
    expect(sentTexts()).toStrictEqual([]);

    await beReady();
    expect(sentTexts()).toStrictEqual(['What does Alex do?']);
    expect(getStoreValue(waitingMessageState)).toBeNull();
  });

  it('no longer awaits the answer to an earlier question, even before the new one leaves', async () => {
    await openGreetedConversation(getStore());
    ask('What does Alex do?');
    cutConnection();
    setStoreValue(answerState, 'missing');
    expect(getStoreValue(isAnswerMissingState)).toBe(true);

    ask('And before?');

    expect(getStoreValue(isAnswerMissingState)).toBe(false);
    expect(getStoreValue(isChatLoaderVisibleState)).toBe(true);
  });

  it('sends only the last question that the visitor pressed while the connection was lost, once', async () => {
    await openGreetedConversation(getStore());
    cutConnection();

    ask('What does Alex do');
    ask('What does Alex do?');
    await beReady();

    expect(sentTexts()).toStrictEqual(['What does Alex do?']);
  });

  it('drops every message in incognito mode, now and later', async () => {
    setStoreValue(incognitoState, true);
    ask('What does Alex do?');
    expect(getStoreValue(waitingMessageState)).toBeNull();

    await openGreetedConversation(getStore());
    ask('And before?');

    expect(sentTexts()).toStrictEqual([]);
    expect(getStoreValue(answerState)).toBe('none');
  });
});
