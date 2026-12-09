import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import ErrorBoundary from './ErrorBoundary.tsx';

function Broken(): never {
  throw new Error('WebGL is not available');
}

it('shows its children while none of them throws', () => {
  render(
    <ErrorBoundary fallback={<p>fallback</p>}>
      <p>scene</p>
    </ErrorBoundary>,
  );

  expect(screen.getByText('scene')).toBeDefined();
  expect(screen.queryByText('fallback')).toBeNull();
});

it('shows the fallback once a child has thrown while rendering', () => {
  // React logs the error it hands to the boundary
  vi.spyOn(console, 'error').mockImplementation(() => undefined);

  render(
    <ErrorBoundary fallback={<p>fallback</p>}>
      <Broken />
    </ErrorBoundary>,
  );

  expect(screen.getByText('fallback')).toBeDefined();
});
