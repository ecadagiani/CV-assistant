import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ErrorBoundary from './index.tsx';

/** Shows its text, and throws while rendering when the text is `broken`. */
const Text = vi.fn(({ text }: { text: string }) => {
  if (text === 'broken') throw new Error('broken text');
  return <p>{text}</p>;
});

/** A boundary around a text that fails, tried again when its resetKey changes. */
const boundary = (text: string, resetKey: number) => (
  <ErrorBoundary fallback={<p>fallback</p>} resetKey={resetKey}>
    <Text text={text} />
  </ErrorBoundary>
);

beforeEach(() => {
  // React writes the caught error to the console
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('ErrorBoundary', () => {
  it('shows its fallback in place of the children that fail, and leaves what is around them', () => {
    const { container } = render(
      <div>
        <p>before</p>
        {boundary('broken', 1)}
        <p>after</p>
      </div>,
    );

    expect(container.textContent).toBe('beforefallbackafter');
  });

  it('shows the children again when they render after a change of resetKey', () => {
    const { container, rerender } = render(boundary('broken', 1));

    rerender(boundary('fixed', 2));

    expect(container.textContent).toBe('fixed');
  });

  it('stays on its fallback while resetKey is the same', () => {
    const { rerender } = render(boundary('broken', 1));

    rerender(boundary('fixed', 1));

    expect(screen.getByText('fallback')).toBeTruthy();
  });

  it('tries the children that still fail once per change of resetKey', () => {
    const { rerender } = render(boundary('fine', 1));
    // React renders twice what fails before it gives up
    rerender(boundary('broken', 2));
    const rendersOfOneTry = Text.mock.calls.filter(([{ text }]) => text === 'broken').length;
    Text.mockClear();

    rerender(boundary('broken', 3));

    expect(Text).toHaveBeenCalledTimes(rendersOfOneTry);
    expect(screen.getByText('fallback')).toBeTruthy();
  });
});
