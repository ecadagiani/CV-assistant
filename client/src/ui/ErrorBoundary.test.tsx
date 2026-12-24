import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ErrorBoundary from './ErrorBoundary';

function Broken(): never {
  throw new Error('broken');
}

describe('ErrorBoundary', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockReturnValue(); // React reports each error that it catches
  });

  it('should show its fallback when its children fail', () => {
    const { container } = render(
      <ErrorBoundary fallback="fallback">
        <Broken />
      </ErrorBoundary>,
    );

    expect(container.textContent).toBe('fallback');
  });

  it('should keep its fallback when it renders again', () => {
    const { container, rerender } = render(
      <ErrorBoundary fallback="fallback" resetKey={1}>
        <Broken />
      </ErrorBoundary>,
    );

    rerender(
      <ErrorBoundary fallback="fallback" resetKey={1}>
        fixed
      </ErrorBoundary>,
    );

    expect(container.textContent).toBe('fallback');
  });

  it('should try its children again when resetKey changes', () => {
    const { container, rerender } = render(
      <ErrorBoundary fallback="fallback" resetKey={1}>
        <Broken />
      </ErrorBoundary>,
    );

    rerender(
      <ErrorBoundary fallback="fallback" resetKey={2}>
        fixed
      </ErrorBoundary>,
    );

    expect(container.textContent).toBe('fixed');
  });
});
