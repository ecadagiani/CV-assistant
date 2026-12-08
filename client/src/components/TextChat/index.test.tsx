import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { fakeSocket } from '../../../test/helpers/fakeSocket.ts';
import { getStoreValue, renderWithStore } from '../../../test/helpers/store.tsx';
import { USER_MESSAGE_TYPE } from '../../constants/index.ts';
import i18n from '../../i18n/index.ts';
import { defaultInputValueState } from '../../store/input.ts';
import TextChat from './index.jsx';

describe('TextChat', () => {
  it('renders the markdown of the text in the language of the visitor', async () => {
    renderWithStore(<TextChat text={{ en: 'Hello **Sam**', fr: 'Bonjour **Sam**' }} />);
    expect(screen.getByText('Sam').tagName).toBe('STRONG');
    expect(screen.getByText(/Hello/)).toBeDefined();

    await act(() => i18n.changeLanguage('fr'));

    expect(screen.getByText(/Bonjour/)).toBeDefined();
  });

  it('turns an intent-link directive into a button that sends its input and payload', () => {
    renderWithStore(<TextChat text='See :intent-link[the skills]{input="Show skills" payload=skills autoSend=true}' />);

    fireEvent.click(screen.getByRole('button', { name: 'the skills' }));

    expect(fakeSocket.emittedPayloads('send_userMessage')).toStrictEqual([
      { content: { payload: 'skills', text: 'Show skills' }, language: 'en', type: USER_MESSAGE_TYPE.DEFAULT },
    ]);
  });

  it('fills the input instead of sending when autoSend is false', () => {
    renderWithStore(
      <TextChat text=':intent-link[experience]{input="Show experience" payload=experience autoSend=false}' />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'experience' }));

    expect(fakeSocket.emitted).toStrictEqual([]);
    expect(getStoreValue(defaultInputValueState)).toStrictEqual({ payload: 'experience', value: 'Show experience' });
  });

  it('renders the link as plain text when intent links are disabled', () => {
    renderWithStore(<TextChat disableIntentLink text=':intent-link[the skills]{input="Show skills" payload=skills}' />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('the skills')).toBeDefined();
  });
});
