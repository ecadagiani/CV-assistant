import { describe, expect, it, vi } from 'vitest';

import { reportCaughtError } from './reportCaughtError';

describe('reportCaughtError', () => {
  it('should report only the first error of a boundary, as a text can fail again at each piece of it', () => {
    const consoleError = vi.spyOn(console, 'error').mockReturnValue();
    const errorBoundary = {};

    reportCaughtError('first error', { componentStack: 'at Text', errorBoundary });
    reportCaughtError('second error', { componentStack: 'at Text', errorBoundary });

    expect(consoleError).toHaveBeenCalledExactlyOnceWith('first error', 'at Text');
  });

  it('should report the error of each boundary', () => {
    const consoleError = vi.spyOn(console, 'error').mockReturnValue();

    reportCaughtError('error of a text', { componentStack: 'at Text', errorBoundary: {} });
    reportCaughtError('error of an image', { componentStack: 'at Image', errorBoundary: {} });

    expect(consoleError.mock.calls).toStrictEqual([
      ['error of a text', 'at Text'],
      ['error of an image', 'at Image'],
    ]);
  });
});
