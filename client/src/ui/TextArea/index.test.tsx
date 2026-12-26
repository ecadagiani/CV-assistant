/** Ctrl+Enter and Alt+Enter, which insert a line break, are in e2e/writing.spec.ts. */
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import TextArea from '.';

describe('TextArea', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('data-keyboard');
  });

  it('should call onEnter instead of inserting a line break when Enter is pressed', () => {
    const onEnter = vi.fn();
    render(<TextArea onEnter={onEnter} />);

    const insertsLineBreak = fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter' });

    expect(onEnter).toHaveBeenCalledOnce();
    expect(insertsLineBreak).toBe(false);
  });

  it('should let the browser insert a line break when Shift is held', () => {
    const onEnter = vi.fn();
    render(<TextArea onEnter={onEnter} />);

    const insertsLineBreak = fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter', shiftKey: true });

    expect(onEnter).not.toHaveBeenCalled();
    expect(insertsLineBreak).toBe(true);
  });

  // an iPhone turns Shift on by itself after a sentence
  it('should call onEnter when the keyboard of a touch screen sends Enter with Shift', () => {
    const onEnter = vi.fn();
    document.documentElement.toggleAttribute('data-keyboard', true);
    render(<TextArea onEnter={onEnter} />);

    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter', shiftKey: true });

    expect(onEnter).toHaveBeenCalledOnce();
  });

  it('should leave Enter to the keyboard when it composes a character', () => {
    const onEnter = vi.fn();
    render(<TextArea onEnter={onEnter} />);

    fireEvent.keyDown(screen.getByRole('textbox'), { isComposing: true, key: 'Enter' });

    expect(onEnter).not.toHaveBeenCalled();
  });

  it('should let the browser insert a line break when it has no onEnter', () => {
    render(<TextArea />);

    const insertsLineBreak = fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter' });

    expect(insertsLineBreak).toBe(true);
  });
});
