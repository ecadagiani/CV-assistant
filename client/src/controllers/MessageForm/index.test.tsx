import { act, fireEvent, screen } from '@testing-library/react';
import { Profiler } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeSocket } from '../../../test/helpers/fakeSocket.ts';
import { matchQueries } from '../../../test/helpers/matchMedia.ts';
import { getStoreValue, renderWithStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { DEFAULT_INPUT_MAX_LENGTH, RESPONSE_TYPE } from '../../constants/index.ts';
import { answerState } from '../../store/chat.ts';
import { defaultInputValueState } from '../../store/input.ts';
import { addMessageState, waitingMessageState } from '../../store/messages.ts';
import { currentNoticeState } from '../../store/notices.ts';
import { MEDIA } from '../../styles/breakpoints.ts';
import MessageForm from './index.tsx';

const input = () => screen.getByRole('textbox', { name: 'Your question' });
const sendButton = () => screen.getByRole('button', { name: 'Send' });
const isDisabled = () => sendButton().getAttribute('aria-disabled') === 'true';
const type = (value: string) => fireEvent.change(input(), { target: { value } });
const sentTexts = () =>
  fakeSocket.emittedPayloads('send_userMessage').map((message) => (message as { content: unknown }).content);

function renderForm(options: { isConnected?: boolean } = {}) {
  renderWithStore(<MessageForm />, options);
}

describe('MessageForm', () => {
  it('sends the trimmed text on Enter, then empties the input', () => {
    renderForm();

    type('  What does Alex do?  ');
    fireEvent.keyDown(input(), { key: 'Enter' });

    expect(fakeSocket.emittedPayloads('send_userMessage')).toStrictEqual([
      { content: { payload: '', text: 'What does Alex do?' }, language: 'en', type: 'DEFAULT' },
    ]);
    expect(input()).toHaveProperty('value', '');
  });

  it('sends with the button too', () => {
    renderForm();
    type('Hello');

    fireEvent.click(sendButton());

    expect(sentTexts()).toStrictEqual([{ payload: '', text: 'Hello' }]);
  });

  it('sends nothing for a blank text', () => {
    renderForm();

    type('   ');
    fireEvent.keyDown(input(), { key: 'Enter' });
    fireEvent.click(sendButton());

    expect(isDisabled()).toBe(true);
    expect(fakeSocket.emitted).toStrictEqual([]);
  });

  it('sends the payload of the link that filled the field, until the visitor changes its text', () => {
    renderForm();
    setStoreValue(defaultInputValueState, { payload: 'skills', value: 'Your skills?' });
    fireEvent.keyDown(input(), { key: 'Enter' });
    setStoreValue(answerState, 'none');

    setStoreValue(defaultInputValueState, { payload: 'skills', value: 'Your skills?' });
    type('Your skills in 2020?');
    fireEvent.keyDown(input(), { key: 'Enter' });

    expect(sentTexts()).toStrictEqual([
      { payload: 'skills', text: 'Your skills?' },
      { payload: '', text: 'Your skills in 2020?' },
    ]);
  });

  it('keeps the text while an answer is awaited, says so, and takes it once the server is silent for too long', () => {
    renderForm();
    type('What does Alex do?');
    fireEvent.keyDown(input(), { key: 'Enter' });

    type('And before?');
    expect(isDisabled()).toBe(true);
    fireEvent.keyDown(input(), { key: 'Enter' });

    expect(input()).toHaveProperty('value', 'And before?');
    expect(getStoreValue(currentNoticeState)).toStrictEqual({ type: 'textKept' });
    expect(sentTexts()).toHaveLength(1);

    setStoreValue(answerState, 'missing');
    expect(isDisabled()).toBe(false);
    fireEvent.keyDown(input(), { key: 'Enter' });
    expect(sentTexts()).toHaveLength(2);
  });

  it('takes one question while the connection is missing, which leaves when it comes back', () => {
    renderForm({ isConnected: false });
    type('What does Alex do?');
    fireEvent.keyDown(input(), { key: 'Enter' });

    expect(input()).toHaveProperty('value', '');
    expect(fakeSocket.emitted).toStrictEqual([]);
    expect(getStoreValue(waitingMessageState)).toMatchObject({ content: { content: { text: 'What does Alex do?' } } });

    type('And before?');
    expect(isDisabled()).toBe(true);
  });

  it('does not render again for each word of the answer that is being written', () => {
    const onRender = vi.fn();
    renderWithStore(
      <Profiler id="form" onRender={onRender}>
        <MessageForm />
      </Profiler>,
    );
    const write = (text: string) => {
      setStoreValue(addMessageState, {
        content: { isVerified: false, text },
        date: new Date('2026-12-07T10:00:00.000Z'),
        id: 'answer-1',
        isOwn: false,
        type: RESPONSE_TYPE.LLM_RESPONSE,
      });
    };
    write('Alex');
    onRender.mockClear();

    write('Alex draws');

    expect(onRender).not.toHaveBeenCalled();
  });

  it(`cuts what goes past ${String(DEFAULT_INPUT_MAX_LENGTH)} characters`, () => {
    renderForm();

    type('a'.repeat(DEFAULT_INPUT_MAX_LENGTH + 1));

    expect(input()).toHaveProperty('value', 'a'.repeat(DEFAULT_INPUT_MAX_LENGTH));
  });
});

describe('the focus of the question', () => {
  beforeEach(() => {
    matchQueries(MEDIA.fine);
  });

  it('comes when the page opens and after an answer, for a visitor who does nothing else', () => {
    renderForm();
    expect(document.activeElement).toBe(input());

    setStoreValue(answerState, 'pending');
    act(() => {
      input().blur();
    });
    setStoreValue(answerState, 'none');
    expect(document.activeElement).toBe(input());
  });

  it('leaves the visitor where they are: on a link, or on a text that they select', () => {
    renderForm();
    const link = document.body.appendChild(document.createElement('button'));
    link.focus();
    setStoreValue(answerState, 'pending');
    expect(document.activeElement).toBe(link);

    link.textContent = 'Some text';
    link.blur();
    document.getSelection()?.selectAllChildren(link);
    setStoreValue(answerState, 'none');
    expect(document.activeElement).toBe(document.body);

    document.getSelection()?.removeAllRanges();
    link.remove();
  });

  it('never comes by itself on a touch screen, where it opens the keyboard', () => {
    matchQueries();
    renderForm();

    setStoreValue(answerState, 'pending');
    setStoreValue(answerState, 'none');

    expect(document.activeElement).toBe(document.body);
  });
});
