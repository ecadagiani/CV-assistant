import { fireEvent, screen } from '@testing-library/react';
import { getRecoil } from 'recoil-nexus';
import { describe, expect, it } from 'vitest';

import { fakeSocket } from '../../../test/helpers/fakeSocket.ts';
import { renderWithStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { INPUT_TYPE, USER_MESSAGE_TYPE } from '../../constants/index.js';
import { isInputDisabledState } from '../../store/chat.js';
import { inputTypeState } from '../../store/input.js';
import FormContactSimple from './index.jsx';

const emailInput = () => screen.getByRole('textbox', { name: /Email/ });
const nameInput = () => screen.getByRole('textbox', { name: /Name/ });
const bodyInput = () => screen.getByRole('textbox', { name: /body of your message/ });

function renderForm(serverData: Record<string, string> = {}, options: { isConnected?: boolean } = {}) {
  renderWithStore(<FormContactSimple />, options);
  setStoreValue(isInputDisabledState, false);
  setStoreValue(inputTypeState, { data: serverData, type: INPUT_TYPE.CONTACT_SIMPLE });
}

function fill(values: { body?: string; email?: string; name?: string }) {
  if (values.email !== undefined) fireEvent.change(emailInput(), { target: { value: values.email } });
  if (values.name !== undefined) fireEvent.change(nameInput(), { target: { value: values.name } });
  if (values.body !== undefined) fireEvent.change(bodyInput(), { target: { value: values.body } });
}

describe('FormContactSimple', () => {
  it('fills in the values the server already knows', () => {
    renderForm({ email: 'sam@example.test', name: 'Sam Visitor' });

    expect(emailInput()).toHaveProperty('value', 'sam@example.test');
    expect(nameInput()).toHaveProperty('value', 'Sam Visitor');
    expect(bodyInput()).toHaveProperty('value', '');
  });

  it('shows the missing fields instead of sending', () => {
    renderForm();
    fill({ body: '   ', email: 'sam@example.test' });

    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    expect(screen.getByText('Name is required')).toBeDefined();
    expect(screen.getByText('Message is required')).toBeDefined();
    expect(screen.queryByText('Email is required')).toBeNull();
    expect(fakeSocket.emitted).toStrictEqual([]);
  });

  it('refuses an email without a domain extension, which the browser accepts', () => {
    renderForm();
    fill({ body: 'Hello', email: 'sam@example', name: 'Sam' });

    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    expect(screen.getByText('Email is not valid')).toBeDefined();
    expect(fakeSocket.emitted).toStrictEqual([]);
  });

  it('sends the message once the visitor confirms', async () => {
    renderForm();
    fill({ body: 'Are you available in January?', email: 'sam@example.test', name: 'Sam Visitor' });

    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(fakeSocket.emitted).toStrictEqual([]);
    fireEvent.click(await screen.findByRole('button', { name: 'Yes' }));

    expect(fakeSocket.emittedPayloads('send_userMessage')).toStrictEqual([
      {
        content: { body: 'Are you available in January?', email: 'sam@example.test', name: 'Sam Visitor' },
        language: 'en',
        type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND,
      },
    ]);
  });

  it('goes back to the default input once the visitor confirms the cancellation', async () => {
    renderForm();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Yes' }));

    expect(fakeSocket.emittedPayloads('send_userMessage')).toStrictEqual([
      { content: {}, language: 'en', type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL },
    ]);
    expect(getRecoil(inputTypeState)).toStrictEqual({ data: {}, type: INPUT_TYPE.DEFAULT });
  });

  it('disables its buttons while the socket is disconnected', () => {
    renderForm({}, { isConnected: false });

    expect(screen.getByRole('button', { name: 'Send' })).toHaveProperty('disabled', true);
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveProperty('disabled', true);
  });
});
