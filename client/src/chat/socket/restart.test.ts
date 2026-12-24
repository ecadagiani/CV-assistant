/** What the visitor asked around a restart, and around the undo of it. */
import { act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { AppStore } from '../../store/chat.ts';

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
  sentTexts,
  serveConversation,
  textMessage,
  textPayload,
} from '../../../test/helpers/openedConversation.ts';
import { getStore, getStoreValue, resetStore } from '../../../test/helpers/store.tsx';
import { answerState, isChatLoaderVisibleState, streamingMessageIdState } from '../../store/chat.ts';
import { connectionState } from '../../store/connection.ts';
import { waitingMessageState } from '../../store/messages.ts';
import { leaveConversation, restartConversation, undoRestart } from './conversation.ts';

vi.mock('../../services/api.ts');

const press = (action: (store: AppStore) => void) =>
  act(async () => {
    action(getStore());
    await vi.advanceTimersByTimeAsync(0);
  });

/** The visitor starts another conversation, and the server greets them there. */
async function restartAnswered(): Promise<void> {
  serveConversation('conversation-2');
  await press(restartConversation);
  await beReady();
  await greet();
}

beforeEach(async () => {
  vi.useFakeTimers();
  resetStore();
  await openGreetedConversation(getStore());
});

afterEach(() => {
  leaveConversation();
  vi.useRealTimers();
});

describe('restartConversation', () => {
  it('sends a question asked while the new conversation opens, once it is open', async () => {
    serveConversation('conversation-2');
    await press(restartConversation);
    expect(getStoreValue(connectionState)).toBe('opening');

    ask('What did Alex do?');
    await beReady();
    expect(sentTexts()).toStrictEqual([]);
    await greet();
    expect(sentTexts()).toStrictEqual(['What did Alex do?']);
  });
});

describe('undoRestart', () => {
  it('opens on the answer to the question asked just before the restart, which came meanwhile', async () => {
    ask('What did Alex do?');
    await restartAnswered();
    expect(getStoreValue(answerState)).toBe('none');

    serveConversation('conversation-1', [
      historyQuestion('What did Alex do?'),
      textMessage('q1_response0', 'Alex built robots.'),
    ]);
    await press(undoRestart);
    expect(getStoreValue(answerState)).toBe('pending');
    await beReady();
    await act(() => vi.advanceTimersByTimeAsync(0));

    expect(answerIds().at(-1)).toBe('q1_response0');
    expect(getStoreValue(answerState)).toBe('none');
  });

  it('waits for the rest of the text that was being written, which its connection no longer brings', async () => {
    ask('What did Alex do?');
    await act(() =>
      fakeSocket.receive('send_responses', { keepWaiting: true, responses: [llmMessage('q1_response0', '')] }),
    );
    await act(() => fakeSocket.receive('send_stream', { content: 'Alex', isDone: false, messageId: 'q1_response0' }));
    expect(getStoreValue(streamingMessageIdState)).toBe('q1_response0');
    await restartAnswered();

    await press(undoRestart);

    expect(getStoreValue(streamingMessageIdState)).toBeNull();
    expect(getStoreValue(isChatLoaderVisibleState)).toBe(true);
  });

  it('lets the next question leave, and its answer come', async () => {
    await restartAnswered();
    await press(undoRestart);
    await beReady();

    ask('What did Alex do?');
    expect(sentTexts()).toStrictEqual(['What did Alex do?']);
    await act(() => fakeSocket.receive('send_responses', textPayload('answer', 'Alex built robots.')));
    expect(answerIds().at(-1)).toBe('answer');
  });

  it('gives back the question that waited for the connection, which did not leave in the new conversation', async () => {
    cutConnection();
    ask('What did Alex do?');
    await restartAnswered();
    expect(sentTexts()).toStrictEqual([]);

    await press(undoRestart);
    expect(getStoreValue(waitingMessageState)).toMatchObject({ content: { content: { text: 'What did Alex do?' } } });
    await beReady();
    expect(sentTexts()).toStrictEqual(['What did Alex do?']);
  });

  it('does not take the question that waited in the new conversation', async () => {
    serveConversation('conversation-2');
    await press(restartConversation);
    ask('What did Alex do?');

    await press(undoRestart);
    await beReady();

    expect(sentTexts()).toStrictEqual([]);
    expect(getStoreValue(waitingMessageState)).toBeNull();
  });
});
