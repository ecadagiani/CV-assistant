import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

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

describe('TextArea', () => {
  it('calls onEnter for Enter alone, and leaves Shift+Enter to the browser, which makes a line', () => {
    const onEnter = vi.fn();
    render(<Field onEnter={onEnter} />);

    expect(fireEvent.keyDown(field(), { key: 'Enter', shiftKey: true })).toBe(true);
    expect(onEnter).not.toHaveBeenCalled();

    expect(fireEvent.keyDown(field(), { key: 'Enter' })).toBe(false);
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
