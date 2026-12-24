import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import TextArea from './index.tsx';

function Field({ onEnter }: { onEnter?: () => void }) {
  const [value, setValue] = useState('one two');
  return (
    <TextArea
      aria-label="Text"
      onChange={(event) => {
        setValue(event.target.value);
      }}
      onEnter={onEnter}
      value={value}
    />
  );
}

const field = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Text' });

afterEach(() => {
  document.documentElement.removeAttribute('data-keyboard');
});

describe('TextArea', () => {
  it('calls onEnter for Enter alone, and leaves Shift+Enter to the browser, which makes a line', () => {
    const onEnter = vi.fn();
    render(<Field onEnter={onEnter} />);

    expect(fireEvent.keyDown(field(), { key: 'Enter', shiftKey: true })).toBe(true);
    expect(onEnter).not.toHaveBeenCalled();

    expect(fireEvent.keyDown(field(), { key: 'Enter' })).toBe(false);
    expect(onEnter).toHaveBeenCalledOnce();
  });

  // what the send key of an iPhone gives after a sentence, whether its Shift came on by itself or was pressed
  it('calls onEnter for the key of a touch screen, even with Shift', () => {
    const onEnter = vi.fn();
    render(<Field onEnter={onEnter} />);
    document.documentElement.toggleAttribute('data-keyboard', true);

    expect(fireEvent.keyDown(field(), { code: 'Enter', key: 'Enter', keyCode: 13, shiftKey: true })).toBe(false);

    expect(onEnter).toHaveBeenCalledOnce();
  });

  it('leaves Enter to the keyboard that composes a character', () => {
    const onEnter = vi.fn();
    render(<Field onEnter={onEnter} />);

    expect(fireEvent.keyDown(field(), { isComposing: true, key: 'Enter' })).toBe(true);
    expect(onEnter).not.toHaveBeenCalled();
  });

  it('leaves every Enter to the browser without onEnter', () => {
    render(<Field />);

    expect(fireEvent.keyDown(field(), { key: 'Enter' })).toBe(true);
  });
});
