import { describe, expect, it, vi } from 'vitest';

import { listenToScrollInputs } from './scrollInputs';

describe('listenToScrollInputs', () => {
  it.each(['wheel', 'touchmove', 'pointerdown', 'keydown'])(
    'should hear a %s when it is on a text of the list',
    (input) => {
      const list = document.body.appendChild(document.createElement('div'));
      const text = list.appendChild(document.createElement('p'));
      const onInput = vi.fn();
      listenToScrollInputs(list, onInput, new AbortController().signal);

      text.dispatchEvent(new Event(input, { bubbles: true }));

      expect(onInput).toHaveBeenCalledOnce();
    },
  );

  it('should hear a key when nothing has the focus', () => {
    const list = document.body.appendChild(document.createElement('div'));
    const onInput = vi.fn();
    listenToScrollInputs(list, onInput, new AbortController().signal);

    document.body.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'PageUp' }));

    expect(onInput).toHaveBeenCalledOnce();
  });

  it('should hear Tab when it can move the focus from the form into the list', () => {
    const list = document.body.appendChild(document.createElement('div'));
    const field = document.body.appendChild(document.createElement('input'));
    const onInput = vi.fn();
    listenToScrollInputs(list, onInput, new AbortController().signal);

    field.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Tab' }));

    expect(onInput).toHaveBeenCalledOnce();
  });

  it('should not hear a key when the visitor types in the form', () => {
    const list = document.body.appendChild(document.createElement('div'));
    const field = document.body.appendChild(document.createElement('input'));
    const onInput = vi.fn();
    listenToScrollInputs(list, onInput, new AbortController().signal);

    field.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'a' }));

    expect(onInput).not.toHaveBeenCalled();
  });
});
