import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { fakeSocket } from '../../../test/helpers/fakeSocket.ts';
import { getStoreValue, renderWithStore, setStoreValue } from '../../../test/helpers/store.tsx';
import i18n from '../../i18n/index.ts';
import { buttonsState } from '../../store/buttons.ts';
import { incognitoState, isAnswerPendingState } from '../../store/chat.ts';
import { messagesState } from '../../store/messages.ts';
import ChatButtonsList from './index.tsx';

const BUTTONS = [
  { id: 'button-1', payload: 'skills', text: { en: 'Skills', fr: 'Compétences' } },
  { id: 'button-2', payload: 'degree', text: 'Degrees' },
];

function renderButtons(options: { isConnected?: boolean } = {}) {
  renderWithStore(<ChatButtonsList />, options);
  setStoreValue(isAnswerPendingState, false);
  setStoreValue(buttonsState, BUTTONS);
}

describe('ChatButtonsList', () => {
  it('shows each button in the current language', async () => {
    renderButtons();
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toStrictEqual(['Skills', 'Degrees']);

    await act(() => i18n.changeLanguage('fr'));
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toStrictEqual(['Compétences', 'Degrees']);
  });

  it('sends the payload of the clicked button, with its displayed text', () => {
    renderButtons();

    fireEvent.click(screen.getByRole('button', { name: 'Skills' }));

    expect(fakeSocket.emittedPayloads('send_userMessage')).toStrictEqual([
      { content: { payload: 'skills', text: 'Skills' }, language: 'en', type: 'DEFAULT' },
    ]);
  });

  it('sends the text alone of a reply without payload, and shows it as a message of the visitor', () => {
    renderButtons();
    const text = 'What did Alex do before?';
    setStoreValue(buttonsState, [{ id: 'button-3', text: { en: text, fr: text } }]);

    fireEvent.click(screen.getByRole('button', { name: text }));

    // through JSON, as the socket sends it: a payload that is undefined does not leave the client
    expect(JSON.parse(JSON.stringify(fakeSocket.emittedPayloads('send_userMessage')))).toStrictEqual([
      { content: { text }, language: 'en', type: 'DEFAULT' },
    ]);
    expect(getStoreValue(messagesState)).toMatchObject([
      { content: { content: { text }, type: 'DEFAULT' }, isOwn: true, type: 'USER_MESSAGE' },
    ]);
  });

  it('disables the buttons while a reply is awaited', () => {
    renderButtons();

    fireEvent.click(screen.getByRole('button', { name: 'Skills' }));
    fireEvent.click(screen.getByRole('button', { name: 'Degrees' }));

    expect(screen.getByRole('button', { name: 'Degrees' })).toHaveProperty('disabled', true);
    expect(fakeSocket.emittedPayloads('send_userMessage')).toHaveLength(1);
  });

  it('disables the buttons while the socket is disconnected', () => {
    renderButtons({ isConnected: false });
    expect(screen.getByRole('button', { name: 'Skills' })).toHaveProperty('disabled', true);
  });

  it('disables the buttons and sends nothing in incognito mode', () => {
    renderButtons();
    setStoreValue(incognitoState, true);

    const button = screen.getByRole('button', { name: 'Skills' });
    fireEvent.click(button);

    expect(button).toHaveProperty('disabled', true);
    expect(fakeSocket.emitted).toStrictEqual([]);
  });
});
