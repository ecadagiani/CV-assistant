import { createStore } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import { INPUT_TYPE, RESPONSE_TYPE } from 'src/constants';
import i18n, { letAnswerChangeLanguage } from 'src/i18n';
import { answerState } from 'src/store/answer';
import { connectionPhaseState } from 'src/store/connection';
import { currentInputState } from 'src/store/input';
import { messagesState } from 'src/store/messages';
import { suggestedRepliesState } from 'src/store/suggestedReplies';
import { delay } from 'src/utils/delay';

import {
  serverLlmText,
  serverText,
  storedLlmText,
  storedQuestion,
  storedText,
} from '../../../test/helpers/textMessages';
import { showServerResponses } from './showServerResponses';

vi.mock('src/utils/delay');

const OLD_BUTTONS = [{ id: 'button-1', payload: 'skills', text: 'Skills' }];

const HANDLERS = { onRestart: () => undefined, signal: new AbortController().signal };

describe('showServerResponses', () => {
  it('should add the messages of the server to the conversation', async () => {
    const store = createStore();
    store.set(messagesState, [storedQuestion('q1', 'What does Alex do?')]);

    await showServerResponses(store, { responses: [serverText('a1', 'One'), serverText('a2', 'Two')] }, HANDLERS);

    expect(store.get(messagesState)).toStrictEqual([
      storedQuestion('q1', 'What does Alex do?'),
      storedText('a1', 'One'),
      storedText('a2', 'Two'),
    ]);
  });

  it('should no longer await the answer when it is whole', async () => {
    const store = createStore();
    store.set(answerState, 'pending');

    await showServerResponses(store, { responses: [serverText('a1', 'One')] }, HANDLERS);

    expect(store.get(answerState)).toBe('none');
  });

  it('should show the buttons and the form that come with the answer', async () => {
    const store = createStore();
    const input = { data: {}, type: INPUT_TYPE.CONTACT_SIMPLE };

    await showServerResponses(store, { buttons: [{ payload: 'cv', text: 'CV' }], input, responses: [] }, HANDLERS);

    expect(store.get(suggestedRepliesState)).toMatchObject([{ payload: 'cv', text: 'CV' }]);
    expect(store.get(currentInputState)).toStrictEqual(input);
  });

  it('should keep the old buttons until the last message shows', () => {
    vi.mocked(delay).mockReturnValueOnce(new Promise(() => undefined));
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(suggestedRepliesState, OLD_BUTTONS);

    void showServerResponses(store, { buttons: [], responses: [serverText('a1', 'One')] }, HANDLERS);

    expect(store.get(suggestedRepliesState)).toStrictEqual(OLD_BUTTONS);
  });

  it('should keep the question field until the last message shows', () => {
    vi.mocked(delay).mockReturnValueOnce(new Promise(() => undefined));
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    const input = { data: {}, type: INPUT_TYPE.CONTACT_SIMPLE };

    void showServerResponses(store, { input, responses: [serverText('a1', 'One')] }, HANDLERS);

    expect(store.get(currentInputState)).toStrictEqual({ data: {}, type: 'DEFAULT' });
  });

  it('should keep the buttons on the page when the answer brings none', async () => {
    const store = createStore();
    store.set(suggestedRepliesState, OLD_BUTTONS);

    await showServerResponses(store, { responses: [serverText('a1', 'One')] }, HANDLERS);

    expect(store.get(suggestedRepliesState)).toStrictEqual(OLD_BUTTONS);
  });

  it('should keep the contact form open when the answer brings no form', async () => {
    const store = createStore();
    store.set(currentInputState, { data: {}, type: INPUT_TYPE.CONTACT_SIMPLE });

    await showServerResponses(store, { input: null, responses: [serverText('a1', 'One')] }, HANDLERS);

    expect(store.get(currentInputState)).toStrictEqual({ data: {}, type: INPUT_TYPE.CONTACT_SIMPLE });
  });

  it('should go on waiting, with the same buttons, when the server says that the rest is on its way', async () => {
    const store = createStore();
    store.set(answerState, 'pending');
    store.set(suggestedRepliesState, OLD_BUTTONS);

    await showServerResponses(
      store,
      { buttons: [], keepWaiting: true, responses: [serverText('wait', 'I am thinking')] },
      HANDLERS,
    );

    expect(store.get(answerState)).toBe('pending');
    expect(store.get(suggestedRepliesState)).toStrictEqual(OLD_BUTTONS);
  });

  it('should await the rest of an answer that was given up', async () => {
    const store = createStore();
    store.set(answerState, 'missing');

    await showServerResponses(store, { keepWaiting: true, responses: [serverText('a1', 'One')] }, HANDLERS);

    expect(store.get(answerState)).toBe('pending');
  });

  it('should complete the streamed text in its place, above the rest of the answer', async () => {
    const store = createStore();
    store.set(messagesState, [
      storedQuestion('q1', 'What does Alex do?'),
      storedLlmText('a1', 'Alex builds'),
      storedText('wait', 'I am thinking'),
    ]);

    await showServerResponses(
      store,
      { completesResponseId: 'a1', responses: [serverLlmText('a1', 'Alex builds robots.'), serverText('a2', 'Two')] },
      HANDLERS,
    );

    expect(store.get(messagesState)).toStrictEqual([
      storedQuestion('q1', 'What does Alex do?'),
      storedLlmText('a1', 'Alex builds robots.'),
      storedText('wait', 'I am thinking'),
      storedText('a2', 'Two'),
    ]);
  });
});

describe('showServerResponses, when the visitor wrote again before the end of a streamed answer', () => {
  it('should complete the text alone', async () => {
    const store = createStore();
    store.set(messagesState, [
      storedQuestion('q1', 'What does Alex do?'),
      storedLlmText('a1', 'Alex builds'),
      storedQuestion('q2', 'What does Alex do?'),
    ]);

    await showServerResponses(
      store,
      { completesResponseId: 'a1', responses: [serverLlmText('a1', 'Alex builds robots.'), serverText('a2', 'Two')] },
      HANDLERS,
    );

    expect(store.get(messagesState)).toStrictEqual([
      storedQuestion('q1', 'What does Alex do?'),
      storedLlmText('a1', 'Alex builds robots.'),
      storedQuestion('q2', 'What does Alex do?'),
    ]);
  });

  it('should leave the page to the next answer', async () => {
    const store = createStore();
    store.set(messagesState, [
      storedQuestion('q1', 'What does Alex do?'),
      storedLlmText('a1', 'Alex builds'),
      storedQuestion('q2', 'What does Alex do?'),
    ]);
    store.set(answerState, 'pending');
    store.set(suggestedRepliesState, OLD_BUTTONS);

    await showServerResponses(store, { buttons: [], completesResponseId: 'a1', responses: [] }, HANDLERS);

    expect(store.get(answerState)).toBe('pending');
    expect(store.get(suggestedRepliesState)).toStrictEqual(OLD_BUTTONS);
  });

  it('should leave the language of the page to the next answer', async () => {
    letAnswerChangeLanguage();
    const store = createStore();
    store.set(messagesState, [
      storedQuestion('q1', 'What does Alex do?'),
      storedLlmText('a1', 'Alex builds'),
      storedQuestion('q2', 'What does Alex do?'),
    ]);

    await showServerResponses(
      store,
      { completesResponseId: 'a1', language: 'fr', languageSource: 'detection', responses: [] },
      HANDLERS,
    );

    expect(i18n.language).toBe('en');
  });

  it('should leave the language of the next question to its own answer', async () => {
    const store = createStore();
    store.set(messagesState, [storedLlmText('a1', 'Alex builds'), storedQuestion('q2', 'What does Alex do?')]);

    await showServerResponses(store, { completesResponseId: 'a1', language: 'fr', responses: [] }, HANDLERS);

    expect(store.get(messagesState).at(-1)).toStrictEqual(storedQuestion('q2', 'What does Alex do?'));
  });
});

describe('showServerResponses, for a restart asked in the chat', () => {
  const RESTART = { date: '2026-12-07T10:00:00.000Z', id: 'restart', type: RESPONSE_TYPE.RESTART };

  it('should start another conversation', async () => {
    const store = createStore();
    const onRestart = vi.fn();

    await showServerResponses(store, { responses: [RESTART] }, { ...HANDLERS, onRestart });

    expect(onRestart).toHaveBeenCalledExactlyOnceWith(store);
  });

  it('should no longer await an answer, which an undo would wait for again', async () => {
    const store = createStore();
    store.set(answerState, 'pending');

    await showServerResponses(store, { responses: [RESTART] }, HANDLERS);

    expect(store.get(answerState)).toBe('none');
  });
});

describe('showServerResponses, for the language', () => {
  it('should give the question the language of its answer', async () => {
    const store = createStore();
    store.set(messagesState, [storedQuestion('q1', 'What does Alex do?')]);

    await showServerResponses(store, { language: 'fr', responses: [] }, HANDLERS);

    expect(store.get(messagesState)).toMatchObject([{ content: { language: 'fr' } }]);
  });

  it('should give the page the language that the visitor asked for', async () => {
    letAnswerChangeLanguage();

    await showServerResponses(createStore(), { language: 'fr', languageSource: 'request', responses: [] }, HANDLERS);

    expect(i18n.language).toBe('fr');
  });

  it('should keep the language of the page when the server gives no reason to change it', async () => {
    letAnswerChangeLanguage();

    await showServerResponses(createStore(), { language: 'fr', responses: [] }, HANDLERS);

    expect(i18n.language).toBe('en');
  });
});
