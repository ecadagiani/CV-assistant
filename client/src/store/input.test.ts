import { createStore } from 'jotai';
import { describe, expect, it } from 'vitest';

import { INPUT_TYPE } from '../constants/index.ts';
import { contactInputValueState, inputTypeState, showInputState } from './input.ts';

const contact = (data: { body?: string; email?: string; name?: string }) => ({
  data,
  type: INPUT_TYPE.CONTACT_SIMPLE,
});
const DEFAULT_INPUT = { data: {}, type: INPUT_TYPE.DEFAULT };

describe('showInputState', () => {
  it('opens the contact form with the fields the server knows, the others empty', () => {
    const store = createStore();
    store.set(contactInputValueState, { body: 'left from before', email: '', name: '' });

    store.set(showInputState, contact({ email: 'sam@example.test' }));

    expect(store.get(inputTypeState)).toStrictEqual(contact({ email: 'sam@example.test' }));
    expect(store.get(contactInputValueState)).toStrictEqual({ body: '', email: 'sam@example.test', name: '' });
  });

  it('replaces only the fields the server sends again while the contact form is open', () => {
    const store = createStore();
    store.set(showInputState, contact({}));
    store.set(contactInputValueState, { body: 'Hello', email: 'typed@example.test', name: 'Sam' });

    store.set(showInputState, contact({ email: 'sam@example.test', name: '' }));

    expect(store.get(contactInputValueState)).toStrictEqual({ body: 'Hello', email: 'sam@example.test', name: 'Sam' });
  });

  it.each([{}, { body: '', email: '', name: '' }])('keeps the typed fields when the server sends %j', (data) => {
    const store = createStore();
    const typed = { body: 'Hello', email: 'typed@example.test', name: 'Sam' };
    store.set(showInputState, contact({}));
    store.set(contactInputValueState, typed);

    store.set(showInputState, contact(data));

    expect(store.get(contactInputValueState)).toStrictEqual(typed);
  });

  it('shows the default form, and opens the contact form empty again afterwards', () => {
    const store = createStore();
    store.set(showInputState, contact({ name: 'Sam' }));

    store.set(showInputState, DEFAULT_INPUT);
    expect(store.get(inputTypeState)).toStrictEqual(DEFAULT_INPUT);

    store.set(showInputState, contact({}));
    expect(store.get(contactInputValueState)).toStrictEqual({ body: '', email: '', name: '' });
  });
});
