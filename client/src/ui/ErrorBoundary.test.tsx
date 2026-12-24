import { render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import ErrorBoundary from './ErrorBoundary';

/** Shows its text, and throws while rendering when the text is `broken`. */
function Text({ text }: { text: string }) {
  if (text === 'broken') throw new Error('broken text');
  return text;
}

/** A boundary around a text, tried again when its resetKey changes. */
const boundary = (text: string, resetKey: number) => (
  <ErrorBoundary fallback="fallback" resetKey={resetKey}>
    <Text text={text} />
  </ErrorBoundary>
);

it('stays on its fallback until resetKey changes', () => {
  // React writes the caught error to the console
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const { container, rerender } = render(boundary('broken', 1));

  rerender(boundary('fixed', 1));
  expect(container.textContent).toBe('fallback');

  rerender(boundary('fixed', 2));
  expect(container.textContent).toBe('fixed');
});
