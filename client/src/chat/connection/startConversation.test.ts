import { createStore } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import { INPUT_TYPE } from 'src/constants';
import i18n, { letAnswerChangeLanguage } from 'src/i18n';
import { postStart } from 'src/services/api';
import { answerState } from 'src/store/answer';
import { headlineState } from 'src/store/headline';
import { conversationIdState, userSecretState } from 'src/store/identity';
import { contactInputValueState, currentInputState } from 'src/store/input';
import { messagesState } from 'src/store/messages';
import { suggestedRepliesState } from 'src/store/suggestedReplies';
import { showAllConversationsState } from 'src/store/urlFlags';

import { serverText, storedText } from '../../../test/helpers/textMessages';
import { startConversation } from './startConversation';

vi.mock('src/services/api');

const START = {
  conversationId: 'conversation-1',
  responses: [serverText('greeting', 'Hello')],
  userSecret: 'secret-1',
};

const { signal } = new AbortController();

describe('startConversation', () => {
  it('should ask for the conversation that the browser saved, and say where the visitor comes from', async () => {
    window.history.replaceState(null, '', '/?o=linkedin');
    vi.mocked(postStart).mockResolvedValue(START);
    const store = createStore();
    store.set(userSecretState, 'secret-0');
    store.set(conversationIdState, 'conversation-0');

    await startConversation(store, signal);

    expect(postStart).toHaveBeenCalledExactlyOnceWith(
      {
        allConversations: false,
        conversationId: 'conversation-0',
        language: 'en',
        origin: 'linkedin',
        userSecret: 'secret-0',
      },
      signal,
    );
  });

  it('should ask for every conversation when the page shows them all', async () => {
    vi.mocked(postStart).mockResolvedValue(START);
    const store = createStore();
    store.set(showAllConversationsState, true);

    await startConversation(store, signal);

    expect(postStart).toHaveBeenCalledWith(expect.objectContaining({ allConversations: true }), signal);
  });

  it('should keep the conversation id and the secret that the server gives', async () => {
    vi.mocked(postStart).mockResolvedValue(START);
    const store = createStore();

    const identity = await startConversation(store, signal);

    expect(identity).toStrictEqual({ conversationId: 'conversation-1', userSecret: 'secret-1' });
    expect(store.get(userSecretState)).toBe('secret-1');
    expect(store.get(conversationIdState)).toBe('conversation-1');
  });

  it('should show the history as past messages', async () => {
    vi.mocked(postStart).mockResolvedValue(START);
    const store = createStore();

    await startConversation(store, signal);

    expect(store.get(messagesState)).toStrictEqual([{ ...storedText('greeting', 'Hello'), isPast: true }]);
  });

  it('should no longer await the answer that an earlier connection owed, as the history holds it', async () => {
    vi.mocked(postStart).mockResolvedValue(START);
    const store = createStore();
    store.set(answerState, 'pending');

    await startConversation(store, signal);

    expect(store.get(answerState)).toBe('none');
  });

  it('should show the headline, the buttons and the form of the server', async () => {
    vi.mocked(postStart).mockResolvedValue({
      ...START,
      buttons: [{ payload: 'skills', text: 'Skills' }],
      headline: 'Fictional developer',
      input: { data: { name: 'Sam' }, type: INPUT_TYPE.CONTACT_SIMPLE },
    });
    const store = createStore();

    await startConversation(store, signal);

    expect(store.get(headlineState)).toBe('Fictional developer');
    expect(store.get(suggestedRepliesState)).toMatchObject([{ payload: 'skills', text: 'Skills' }]);
    expect(store.get(currentInputState)).toStrictEqual({ data: { name: 'Sam' }, type: 'CONTACT_SIMPLE' });
    expect(store.get(contactInputValueState)).toStrictEqual({ body: '', email: '', name: 'Sam' });
  });

  it('should forget the headline when the server has none', async () => {
    vi.mocked(postStart).mockResolvedValue(START);
    const store = createStore();
    store.set(headlineState, 'Fictional developer');

    await startConversation(store, signal);

    expect(store.get(headlineState)).toBeNull();
  });

  it('should keep the language of the page when the history ends in another one', async () => {
    vi.mocked(postStart).mockResolvedValue({ ...START, language: 'fr', languageSource: 'request' });
    // the visitor asks a question before the server answers
    letAnswerChangeLanguage();

    await startConversation(createStore(), signal);

    expect(i18n.language).toBe('en');
  });

  it('should reject when the API answers without the conversation id and the secret', async () => {
    vi.spyOn(console, 'error').mockReturnValue();
    vi.mocked(postStart).mockResolvedValue({ responses: [] });

    await expect(startConversation(createStore(), signal)).rejects.toThrow('Invalid answer of /api/start');
  });

  it('should leave the page as it is when the visitor leaves before the answer', async () => {
    vi.mocked(postStart).mockResolvedValue(START);
    const store = createStore();
    const visit = new AbortController();

    const start = startConversation(store, visit.signal);
    visit.abort();

    await expect(start).rejects.toThrow('aborted');
    expect(store.get(messagesState)).toStrictEqual([]);
  });
});
