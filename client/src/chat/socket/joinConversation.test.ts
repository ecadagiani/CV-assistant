import { act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeSocket } from '../../../test/helpers/fakeSocket.ts';
import {
  answerIds,
  ask,
  beReady,
  cutConnection,
  openGreetedConversation,
  sentTexts,
  serveConversation,
  textMessage,
} from '../../../test/helpers/openedConversation.ts';
import { getStore, getStoreValue, resetStore } from '../../../test/helpers/store.tsx';
import i18n from '../../i18n/index.ts';
import { postStart } from '../../services/api.ts';
import { connectionState } from '../../store/connection.ts';
import { leaveConversation, openConversation } from './conversation.ts';

vi.mock('../../services/api.ts');

const connection = () => getStoreValue(connectionState);
const initPayloads = () => fakeSocket.emittedPayloads('send_init');

/** The server refuses an open conversation for 3 seconds: it closes the connection. */
async function openThenBlock(): Promise<void> {
  await openGreetedConversation(getStore());
  vi.useFakeTimers();
  await act(() => fakeSocket.receive('blocked', { 'retry-ms': 3000 }));
  cutConnection('io server disconnect');
}

beforeEach(() => {
  resetStore();
});

afterEach(() => {
  leaveConversation();
  vi.useRealTimers();
});

describe('the connection of a conversation', () => {
  it('leaves the page in the language that the visitor chose before the greeting came', async () => {
    serveConversation('conversation-1');
    await act(() => openConversation(getStore()));
    await beReady();
    await act(() => i18n.changeLanguage('fr'));

    await act(() => fakeSocket.receive('send_responses', { language: 'en', responses: [] }));

    expect(connection()).toBe('open');
    expect(i18n.language).toBe('fr');
  });

  it('is lost until Socket.IO brings it back, without a second greeting', async () => {
    await openGreetedConversation(getStore());

    cutConnection();
    expect(connection()).toBe('lost');

    await beReady();
    expect(connection()).toBe('open');
    expect(initPayloads()).toHaveLength(1);
  });

  it('sends the question asked while it was lost, and looks for no answer: nothing of it is lost', async () => {
    await openGreetedConversation(getStore());
    cutConnection();
    ask('What does Alex do?');

    await beReady();

    expect(sentTexts()).toStrictEqual(['What does Alex do?']);
    // for the opening
    expect(postStart).toHaveBeenCalledOnce();
  });

  it('opens again from the history when it was lost before the greeting, with the question that waits', async () => {
    serveConversation('conversation-1');
    await act(() => openConversation(getStore()));
    await beReady();
    ask('What does Alex do?');
    cutConnection();
    // the greeting went to the lost connection: the server does not send it twice
    serveConversation('conversation-1', [textMessage('init_response0', 'Hello, I am the assistant of Alex.')]);

    await beReady();
    expect(answerIds()).toStrictEqual(['init_response0']);
    expect(connection()).toBe('opening');
    expect(sentTexts()).toStrictEqual([]);

    await beReady();
    await act(() => fakeSocket.receive('send_responses', { responses: [] }));
    expect(answerIds()).toStrictEqual(['init_response0']);
    expect(connection()).toBe('open');
    expect(sentTexts()).toStrictEqual(['What does Alex do?']);
  });

  it('waits for the time that the server asks for before it connects again', async () => {
    await openThenBlock();
    expect(connection()).toBe('lost');

    vi.advanceTimersByTime(2999);
    expect(fakeSocket.connected).toBe(false);
    vi.advanceTimersByTime(1);
    expect(fakeSocket.connected).toBe(true);
  });

  it('does not come back for a conversation that the page left while it was blocked', async () => {
    await openThenBlock();

    leaveConversation();
    vi.advanceTimersByTime(3000);

    expect(fakeSocket.connected).toBe(false);
  });

  it('fails when the server closes it without a delay: Socket.IO does not connect again by itself', async () => {
    await openGreetedConversation(getStore());

    cutConnection('io server disconnect');

    expect(connection()).toBe('failed');
    expect(answerIds()).toStrictEqual(['greeting']);
  });

  it('fails when the server refuses the connection that it had asked to delay', async () => {
    await openThenBlock();
    vi.advanceTimersByTime(3000);

    cutConnection('io server disconnect');

    expect(connection()).toBe('failed');
  });
});
