import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { fakeSocket } from '../../../test/helpers/fakeSocket.ts';
import { renderWithStore, setStoreValue } from '../../../test/helpers/store.tsx';
import i18n from '../../i18n/index.ts';
import { buttonsState } from '../../store/buttons.ts';
import { incognitoState, isInputDisabledState } from '../../store/chat.ts';
import ChatButtonsList from './index.tsx';

const BUTTONS = [
  { id: 'button-1', payload: 'skills', text: { en: 'Skills', fr: 'Compétences' } },
  { id: 'button-2', payload: 'joke', text: 'A joke' },
];

function renderButtons(options: { isConnected?: boolean } = {}) {
  renderWithStore(<ChatButtonsList />, options);
  setStoreValue(isInputDisabledState, false);
  setStoreValue(buttonsState, BUTTONS);
}

describe('ChatButtonsList', () => {
  it('shows each button in the current language', async () => {
    renderButtons();
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toStrictEqual(['Skills', 'A joke']);

    await act(() => i18n.changeLanguage('fr'));
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toStrictEqual(['Compétences', 'A joke']);
  });

  it('sends the payload of the clicked button, with its displayed text', () => {
    renderButtons();

    fireEvent.click(screen.getByRole('button', { name: 'Skills' }));

    expect(fakeSocket.emittedPayloads('send_userMessage')).toStrictEqual([
      { content: { payload: 'skills', text: 'Skills' }, language: 'en', type: 'DEFAULT' },
    ]);
  });

  it('disables the buttons while a reply is awaited', () => {
    renderButtons();

    fireEvent.click(screen.getByRole('button', { name: 'Skills' }));
    fireEvent.click(screen.getByRole('button', { name: 'A joke' }));

    expect(screen.getByRole('button', { name: 'A joke' })).toHaveProperty('disabled', true);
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
