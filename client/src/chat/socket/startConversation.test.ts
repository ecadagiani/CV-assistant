import { act } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getStore, getStoreValue, resetStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { INPUT_TYPE, RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../../constants/index.ts';
import { postStart as callApi } from '../../services/api.ts';
import { buttonsState } from '../../store/buttons.ts';
import { answerState, conversationIdState, userIdState } from '../../store/chat.ts';
import { headlineState } from '../../store/headline.ts';
import { contactInputValueState, inputTypeState } from '../../store/input.ts';
import { messagesState } from '../../store/messages.ts';
import { startConversation } from './startConversation.ts';

vi.mock('../../services/api.ts');

const postStart = vi.mocked(callApi);
const { signal } = new AbortController();
const DATE = '2026-12-07T10:00:00.000Z';

const START_DATA = {
  buttons: [{ payload: 'skills', text: { en: 'Skills', fr: 'Compétences' } }],
  conversationId: 'conversation-1',
  input: { data: {}, type: INPUT_TYPE.DEFAULT },
  responses: [
    {
      content: { content: { text: 'Hi' }, type: USER_MESSAGE_TYPE.DEFAULT },
      date: DATE,
      id: 'q1_user_message',
      isUser: true,
      type: RESPONSE_TYPE.USER_MESSAGE,
    },
    { content: 'Hello', date: DATE, id: 'q1_response0', isUser: false, type: RESPONSE_TYPE.TEXT_RESPONSE },
  ],
  userId: 'user-1',
};

beforeEach(() => {
  resetStore();
});

describe('startConversation', () => {
  it('asks the API for the conversation, with the origin of the query string', async () => {
    window.history.replaceState(null, '', '/?o=linkedin');
    postStart.mockResolvedValue(START_DATA);

    setStoreValue(userIdState, 'u0');
    setStoreValue(conversationIdState, 'c0');
    await act(() => startConversation(getStore(), signal));

    expect(postStart).toHaveBeenCalledWith(
      { allConversations: false, conversationId: 'c0', language: 'en', origin: 'linkedin', userId: 'u0' },
      signal,
    );
  });

  it('fills the store with the ids, the history, the buttons and the input, then gives the ids', async () => {
    postStart.mockResolvedValue(START_DATA);
    // an earlier connection owed an answer: it is in the history
    setStoreValue(answerState, 'pending');

    const ids = await act(() => startConversation(getStore(), signal));

    expect(ids).toStrictEqual({ conversationId: 'conversation-1', userId: 'user-1' });
    expect(getStoreValue(userIdState)).toBe('user-1');
    expect(getStoreValue(conversationIdState)).toBe('conversation-1');
    expect(getStoreValue(messagesState)).toStrictEqual([
      {
        content: START_DATA.responses[0]?.content,
        date: new Date(DATE),
        id: 'q1_user_message',
        isOwn: true,
        isPast: true,
        type: RESPONSE_TYPE.USER_MESSAGE,
      },
      {
        content: 'Hello',
        date: new Date(DATE),
        id: 'q1_response0',
        isOwn: false,
        isPast: true,
        type: RESPONSE_TYPE.TEXT_RESPONSE,
      },
    ]);
    expect(getStoreValue(buttonsState)).toMatchObject([{ payload: 'skills' }]);
    expect(getStoreValue(inputTypeState)).toStrictEqual(START_DATA.input);
    expect(getStoreValue(answerState)).toBe('none');
  });

  it('keeps the lines under the name, and forgets them when the server has none', async () => {
    const headline = { en: 'Fictional developer', fr: 'Développeur fictif' };
    postStart.mockResolvedValueOnce({ ...START_DATA, headline });
    await act(() => startConversation(getStore(), signal));
    expect(getStoreValue(headlineState)).toStrictEqual(headline);

    postStart.mockResolvedValue(START_DATA);
    await act(() => startConversation(getStore(), signal));
    expect(getStoreValue(headlineState)).toBeNull();
  });

  it('opens the contact form with the fields the server knows', async () => {
    const input = { data: { name: 'Sam' }, type: INPUT_TYPE.CONTACT_SIMPLE };
    postStart.mockResolvedValue({ ...START_DATA, input });

    await act(() => startConversation(getStore(), signal));

    expect(getStoreValue(inputTypeState)).toStrictEqual(input);
    expect(getStoreValue(contactInputValueState)).toStrictEqual({ body: '', email: '', name: 'Sam' });
  });

  it('rejects when the API answers without the ids', async () => {
    postStart.mockResolvedValue({ responses: [] });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(startConversation(getStore(), signal)).rejects.toThrow('Invalid answer of /api/start');

    expect(getStoreValue(userIdState)).toBeNull();
  });

  it('leaves the store as it is when the page left the conversation before the answer', async () => {
    const controller = new AbortController();
    postStart.mockImplementation(() => {
      controller.abort();
      return Promise.resolve(START_DATA);
    });

    await expect(startConversation(getStore(), controller.signal)).rejects.toThrow('aborted');

    expect(getStoreValue(conversationIdState)).toBeNull();
    expect(getStoreValue(messagesState)).toStrictEqual([]);
  });
});
