import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { fakeSocket } from '../../../test/helpers/fakeSocket.ts';
import { matchQueries } from '../../../test/helpers/matchMedia.ts';
import { getStoreValue, renderWithStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { INPUT_TYPE, USER_MESSAGE_TYPE } from '../../constants/index.ts';
import { answerState } from '../../store/chat.ts';
import { contactInputValueState, inputTypeState, showInputState } from '../../store/input.ts';
import { MEDIA } from '../../styles/breakpoints.ts';
import ContactForm from './index.tsx';

const LABELS = { body: 'Message', email: 'Email address', name: 'Name' };
const VALID = { body: 'Are you available in January?', email: 'sam@example.test', name: 'Sam Visitor' };

const field = (name: keyof typeof LABELS) => screen.getByRole('textbox', { name: LABELS[name] });
const button = (name: string) => screen.getByRole('button', { name });
const sent = () => fakeSocket.emittedPayloads('send_userMessage');
const errors = () => screen.queryAllByRole('alert').map(({ textContent }) => textContent);

function renderForm(serverData: Record<string, string> = {}, options: { isConnected?: boolean } = {}) {
  renderWithStore(<ContactForm />, options);
  setStoreValue(showInputState, { data: serverData, type: INPUT_TYPE.CONTACT_SIMPLE });
}

function fill(values: Partial<typeof LABELS>) {
  for (const [name, value] of Object.entries(values)) {
    fireEvent.change(field(name as keyof typeof LABELS), { target: { value } });
  }
}

describe('ContactForm', () => {
  it('is named by its title, with fields that the browser can fill and that say they are required', () => {
    renderForm({ email: 'sam@example.test', name: 'Sam Visitor' });

    expect(screen.getByRole('form', { name: 'Write to Eden' })).toBeDefined();
    expect(field('email')).toHaveProperty('value', 'sam@example.test');
    expect(field('name')).toHaveProperty('value', 'Sam Visitor');
    expect(field('email').getAttribute('autocomplete')).toBe('email');
    expect(field('name').getAttribute('autocomplete')).toBe('name');
    expect(field('body')).toHaveProperty('required', true);
  });

  it('sends the message at once, without its outer spaces', () => {
    renderForm();
    fill({ ...VALID, name: ' Sam Visitor ' });

    fireEvent.click(button('Send'));

    expect(sent()).toStrictEqual([{ content: VALID, language: 'en', type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND }]);
  });
});

describe('the errors of the contact form', () => {
  it('names each missing field, and goes to the first one', () => {
    renderForm();
    fill({ body: '   ', email: 'sam@example.test' });
    expect(errors()).toStrictEqual([]);

    fireEvent.click(button('Send'));

    expect(errors()).toStrictEqual(['× Enter your name.', '× Write your message.']);
    expect(document.activeElement).toBe(field('name'));
    expect(field('name').getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById(field('name').getAttribute('aria-describedby') ?? '')?.textContent).toBe(
      '× Enter your name.',
    );
    expect(field('email').getAttribute('aria-invalid')).toBeNull();
    expect(sent()).toStrictEqual([]);

    fill({ name: 'Sam' });
    expect(errors()).toStrictEqual(['× Write your message.']);
  });

  it('checks an address when the visitor leaves it, unless it is empty, then as they correct it', () => {
    renderForm();
    fireEvent.blur(field('email'));
    fill({ email: 'sam@example' });
    expect(errors()).toStrictEqual([]);

    fireEvent.blur(field('email'));
    expect(errors()).toStrictEqual(['× This address is not valid. Example: name@domain.com']);

    fill({ email: 'sam@example.test' });
    expect(errors()).toStrictEqual([]);
  });

  it('says that the server refused the address, keeps every field, and forgets it once corrected', () => {
    matchQueries(MEDIA.fine);
    renderForm();
    fill(VALID);
    act(() => {
      button('Send').focus();
    });
    fireEvent.click(button('Send'));

    setStoreValue(answerState, 'none');
    setStoreValue(showInputState, { data: VALID, refusedField: 'email', type: INPUT_TYPE.CONTACT_SIMPLE });

    expect(errors()).toStrictEqual(['× This address is not accepted. Enter another one.']);
    expect(field('email')).toHaveProperty('value', VALID.email);
    expect(field('body')).toHaveProperty('value', VALID.body);
    expect(document.activeElement).toBe(field('email'));

    fill({ email: 'sam@example.org' });
    expect(errors()).toStrictEqual([]);
  });

  it('leaves the visitor who corrects another field when the refusal comes late', () => {
    matchQueries(MEDIA.fine);
    renderForm();
    fill(VALID);
    fireEvent.click(button('Send'));
    setStoreValue(answerState, 'missing');
    act(() => {
      field('body').focus();
    });
    fill({ body: 'Are you available in March?' });

    setStoreValue(answerState, 'none');
    setStoreValue(showInputState, { data: VALID, refusedField: 'email', type: INPUT_TYPE.CONTACT_SIMPLE });

    expect(errors()).toStrictEqual(['× This address is not accepted. Enter another one.']);
    expect(document.activeElement).toBe(field('body'));
    expect(field('body')).toHaveProperty('value', 'Are you available in March?');
  });
});

describe('the sending of the contact form', () => {
  it('sends once, and lets the visitor change nothing meanwhile', () => {
    renderForm();
    fill(VALID);

    fireEvent.click(button('Send'));
    fireEvent.click(button('Sending'));
    fireEvent.click(button('Cancel'));

    expect(sent()).toHaveLength(1);
    expect(button('Sending').getAttribute('aria-disabled')).toBe('true');
    expect(button('Cancel').getAttribute('aria-disabled')).toBe('true');
    expect(field('body')).toHaveProperty('readOnly', true);
    expect(getStoreValue(inputTypeState)).toMatchObject({ type: INPUT_TYPE.CONTACT_SIMPLE });
  });

  it('says that no confirmation came, keeps the fields, and sends again', () => {
    renderForm();
    fill(VALID);
    fireEvent.click(button('Send'));

    setStoreValue(answerState, 'missing');

    expect(errors()).toStrictEqual(['× No confirmation of sending. Your fields are kept.']);
    expect(field('body')).toHaveProperty('value', VALID.body);
    fireEvent.click(button('Send again'));
    expect(sent()).toHaveLength(2);
  });

  it('keeps the message for the return of the connection', () => {
    renderForm({}, { isConnected: false });
    fill(VALID);

    fireEvent.click(button('Send'));

    expect(sent()).toStrictEqual([]);
    expect(errors()).toStrictEqual(['× No confirmation of sending. Your fields are kept.']);
    expect(button('Send again').getAttribute('aria-disabled')).toBe('false');
  });
});

describe('the cancellation of the contact form', () => {
  it('goes back to the question at once, and keeps what was typed as a draft', () => {
    renderForm();
    fill({ body: 'Hello' });

    fireEvent.click(button('Cancel'));

    expect(sent()).toStrictEqual([{ content: {}, language: 'en', type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL }]);
    expect(getStoreValue(inputTypeState)).toStrictEqual({ data: {}, type: INPUT_TYPE.DEFAULT });
    expect(getStoreValue(contactInputValueState)).toMatchObject({ body: 'Hello' });
  });

  it('keeps the draft of a message that nothing confirmed', () => {
    renderForm();
    fill(VALID);
    fireEvent.click(button('Send'));
    setStoreValue(answerState, 'missing');

    fireEvent.click(button('Cancel'));

    expect(getStoreValue(inputTypeState)).toStrictEqual({ data: {}, type: INPUT_TYPE.DEFAULT });
    expect(getStoreValue(contactInputValueState)).toStrictEqual(VALID);
  });

  it('closes an empty form with Escape, and not one with a text in it', () => {
    renderForm();
    fill({ name: 'Sam' });
    fireEvent.keyDown(field('name'), { key: 'Escape' });
    expect(sent()).toStrictEqual([]);

    fill({ name: '' });
    fireEvent.keyDown(field('name'), { key: 'Escape' });
    expect(sent()).toMatchObject([{ type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL }]);
  });
});

describe('the focus of the contact form', () => {
  it('starts on the first field to fill with a mouse', () => {
    matchQueries(MEDIA.fine);
    renderForm();

    expect(document.activeElement).toBe(field('name'));
  });

  it('starts nowhere on a touch screen, where the keyboard would cover the answer', () => {
    renderForm();

    expect(document.activeElement).toBe(document.body);
  });
});
