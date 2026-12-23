import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { fakeSocket } from '../../../test/helpers/fakeSocket.ts';
import { getStoreValue, renderWithStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { DEFAULT_INPUT_MAX_LENGTH } from '../../constants/index.ts';
import { answerState, incognitoState } from '../../store/chat.ts';
import { waitingMessageState } from '../../store/messages.ts';
import FormDefault from './index.tsx';

const input = () => screen.getByRole('textbox', { name: 'Write a message to the chatbot' });
const sendButton = () => screen.getByRole('button', { name: 'Send a message to the chatbot' });

function renderForm(options: { isConnected?: boolean } = {}) {
  renderWithStore(<FormDefault />, options);
}

describe('FormDefault', () => {
  it('sends the trimmed text on Enter, then empties the input', () => {
    renderForm();

    fireEvent.change(input(), { target: { value: '  What does Alex do?  ' } });
    fireEvent.keyDown(input(), { key: 'Enter' });

    expect(fakeSocket.emittedPayloads('send_userMessage')).toStrictEqual([
      { content: { payload: '', text: 'What does Alex do?' }, language: 'en', type: 'DEFAULT' },
    ]);
    expect(input()).toHaveProperty('value', '');
  });

  it('sends with the button too, and not on Shift+Enter', () => {
    renderForm();
    fireEvent.change(input(), { target: { value: 'Hello' } });

    fireEvent.keyDown(input(), { key: 'Enter', shiftKey: true });
    expect(fakeSocket.emitted).toStrictEqual([]);

    fireEvent.click(sendButton());
    expect(fakeSocket.emittedPayloads('send_userMessage')).toHaveLength(1);
  });

  it('sends nothing while an answer is awaited, until the server is silent for too long', () => {
    renderForm();
    setStoreValue(answerState, 'pending');
    fireEvent.change(input(), { target: { value: 'Hello' } });
    expect(sendButton()).toHaveProperty('disabled', true);

    setStoreValue(answerState, 'missing');
    expect(sendButton()).toHaveProperty('disabled', false);
  });

  it('sends nothing for a blank text', () => {
    renderForm();

    fireEvent.change(input(), { target: { value: '   ' } });
    fireEvent.keyDown(input(), { key: 'Enter' });

    expect(sendButton()).toHaveProperty('disabled', true);
    expect(fakeSocket.emitted).toStrictEqual([]);
  });

  it(`ignores a change past ${String(DEFAULT_INPUT_MAX_LENGTH)} characters`, () => {
    renderForm();
    fireEvent.change(input(), { target: { value: 'a'.repeat(DEFAULT_INPUT_MAX_LENGTH) } });

    fireEvent.change(input(), { target: { value: 'a'.repeat(DEFAULT_INPUT_MAX_LENGTH + 1) } });

    expect(input()).toHaveProperty('value', 'a'.repeat(DEFAULT_INPUT_MAX_LENGTH));
  });

  it('takes one question while the connection is missing, which leaves when it comes back', () => {
    renderForm({ isConnected: false });
    fireEvent.change(input(), { target: { value: 'What does Alex do?' } });
    fireEvent.keyDown(input(), { key: 'Enter' });

    expect(input()).toHaveProperty('value', '');
    expect(fakeSocket.emitted).toStrictEqual([]);
    expect(getStoreValue(waitingMessageState)).toMatchObject({ content: { content: { text: 'What does Alex do?' } } });

    fireEvent.change(input(), { target: { value: 'And before?' } });
    expect(sendButton()).toHaveProperty('disabled', true);
  });

  it('sends nothing in incognito mode, with the button or Enter', () => {
    renderForm();
    setStoreValue(incognitoState, true);
    fireEvent.change(input(), { target: { value: 'Hello' } });

    expect(sendButton()).toHaveProperty('disabled', true);
    fireEvent.keyDown(input(), { key: 'Enter' });
    expect(fakeSocket.emitted).toStrictEqual([]);
  });
});
