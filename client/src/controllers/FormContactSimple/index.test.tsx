import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { fakeSocket } from '../../../test/helpers/fakeSocket.ts';
import { getStoreValue, renderWithStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { INPUT_TYPE, USER_MESSAGE_TYPE } from '../../constants/index.ts';
import { incognitoState, isAnswerPendingState, isServerSilentState } from '../../store/chat.ts';
import { inputTypeState, showInputState } from '../../store/input.ts';
import FormContactSimple from './index.tsx';

const emailInput = () => screen.getByRole('textbox', { name: /Email/ });
const nameInput = () => screen.getByRole('textbox', { name: /Name/ });
const bodyInput = () => screen.getByRole('textbox', { name: /body of your message/ });

function renderForm(serverData: Record<string, string> = {}, options: { isConnected?: boolean } = {}) {
  renderWithStore(<FormContactSimple />, options);
  setStoreValue(isAnswerPendingState, false);
  setStoreValue(showInputState, { data: serverData, type: INPUT_TYPE.CONTACT_SIMPLE });
}

function fill(values: { body?: string; email?: string; name?: string }) {
  if (values.email !== undefined) fireEvent.change(emailInput(), { target: { value: values.email } });
  if (values.name !== undefined) fireEvent.change(nameInput(), { target: { value: values.name } });
  if (values.body !== undefined) fireEvent.change(bodyInput(), { target: { value: values.body } });
}

describe('FormContactSimple', () => {
  it('fills in the values the server already knows, and focuses the first empty field', () => {
    renderForm({ email: 'sam@example.test', name: 'Sam Visitor' });

    expect(emailInput()).toHaveProperty('value', 'sam@example.test');
    expect(nameInput()).toHaveProperty('value', 'Sam Visitor');
    expect(bodyInput()).toHaveProperty('value', '');
    expect(document.activeElement).toBe(bodyInput());
  });

  it('keeps what the visitor typed when the server sends one field again', () => {
    renderForm({ email: 'sam@example.test' });
    fill({ body: 'Hello', name: 'Sam' });

    setStoreValue(showInputState, { data: { email: 'sam@example.org' }, type: INPUT_TYPE.CONTACT_SIMPLE });

    expect(emailInput()).toHaveProperty('value', 'sam@example.org');
    expect(nameInput()).toHaveProperty('value', 'Sam');
    expect(bodyInput()).toHaveProperty('value', 'Hello');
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

  it.each(['SAM@example.test', 'sam.visitor@Example.test', 'SAM@EXAMPLE.TEST'])(
    'sends the email %s as the visitor typed it',
    async (email) => {
      renderForm();
      fill({ body: 'Hello', email, name: 'Sam' });

      fireEvent.click(screen.getByRole('button', { name: 'Send' }));
      fireEvent.click(await screen.findByRole('button', { name: 'Yes' }));

      expect(fakeSocket.emittedPayloads('send_userMessage')).toMatchObject([{ content: { email } }]);
    },
  );

  it('sends the message once when the visitor clicks Yes twice, during the closing animation of the alert', async () => {
    renderForm();
    fill({ body: 'Hello', email: 'sam@example.test', name: 'Sam' });

    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    const yes = await screen.findByRole('button', { name: 'Yes' });
    fireEvent.click(yes);
    expect(yes.isConnected).toBe(true); // still on screen, while the alert closes
    fireEvent.click(yes);

    expect(fakeSocket.emittedPayloads('send_userMessage')).toHaveLength(1);
  });

  it('goes back to the default input once the visitor confirms the cancellation', async () => {
    renderForm();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Yes' }));

    expect(fakeSocket.emittedPayloads('send_userMessage')).toStrictEqual([
      { content: {}, language: 'en', type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL },
    ]);
    expect(getStoreValue(inputTypeState)).toStrictEqual({ data: {}, type: INPUT_TYPE.DEFAULT });
  });

  it('disables its buttons while an answer is awaited, and enables them again when it never comes', () => {
    renderForm();
    setStoreValue(isAnswerPendingState, true);
    expect(screen.getByRole('button', { name: 'Send' })).toHaveProperty('disabled', true);

    setStoreValue(isServerSilentState, true);
    expect(screen.getByRole('button', { name: 'Send' })).toHaveProperty('disabled', false);
  });

  it('disables its buttons while the socket is disconnected', () => {
    renderForm({}, { isConnected: false });

    expect(screen.getByRole('button', { name: 'Send' })).toHaveProperty('disabled', true);
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveProperty('disabled', true);
  });

  it('disables its buttons and sends nothing in incognito mode', () => {
    renderForm();
    setStoreValue(incognitoState, true);
    fill({ body: 'Hello', email: 'sam@example.test', name: 'Sam' });

    expect(screen.getByRole('button', { name: 'Send' })).toHaveProperty('disabled', true);
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveProperty('disabled', true);
    fireEvent.submit(emailInput());
    expect(screen.queryByRole('button', { name: 'Yes' })).toBeNull();
    expect(fakeSocket.emitted).toStrictEqual([]);
  });

  it('gives each required mark its own tooltip', () => {
    renderForm();

    const ids = [...document.querySelectorAll('[data-tooltip-id]')].map((mark) => mark.getAttribute('data-tooltip-id'));

    expect(ids).toHaveLength(3);
    expect(new Set(ids).size).toBe(3);
  });
});
