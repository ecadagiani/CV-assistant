/** What the browser does by itself, the focus, Escape and a press outside, is in e2e/event.spec.ts. */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import Dialog from '.';

describe('Dialog', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('should be open, and named after its title', () => {
    render(
      <Dialog onClose={vi.fn()} title="A robot">
        It counts screws.
      </Dialog>,
    );

    expect(screen.getByRole<HTMLDialogElement>('dialog', { name: 'A robot' }).open).toBe(true);
  });

  it('should give the focus to the button that closes it', () => {
    render(
      <Dialog onClose={vi.fn()} title="A robot">
        It counts screws.
      </Dialog>,
    );

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close' }));
  });

  it('should let the keyboard scroll its text, in Safari too', () => {
    render(
      <Dialog onClose={vi.fn()} title="A robot">
        It counts screws.
      </Dialog>,
    );

    expect(screen.getByText('It counts screws.').tabIndex).toBe(0);
  });

  it('should tell its parent when the visitor closes it', () => {
    const onClose = vi.fn();
    render(
      <Dialog onClose={onClose} title="A robot">
        It counts screws.
      </Dialog>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    act(() => {
      vi.runAllTimers();
    });

    expect(onClose).toHaveBeenCalledOnce();
  });

  it('should close before it leaves the page, so that the browser gives the focus back', () => {
    const { unmount } = render(
      <Dialog onClose={vi.fn()} title="A robot">
        It counts screws.
      </Dialog>,
    );
    const dialog = screen.getByRole<HTMLDialogElement>('dialog');

    unmount();

    expect(dialog.open).toBe(false);
  });

  it('should stay open when React mounts it twice, as it does in development', () => {
    const onClose = vi.fn();
    render(
      <Dialog onClose={onClose} title="A robot">
        It counts screws.
      </Dialog>,
      { wrapper: StrictMode },
    );

    act(() => {
      vi.runAllTimers();
    });

    expect(onClose).not.toHaveBeenCalled();
  });
});
