import { expect, it, vi } from 'vitest';

import { reportCaughtError } from './reportCaughtError.ts';

it('reports the first error of each boundary', () => {
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const [boundary, otherBoundary] = [{}, {}];
  const [first, second, other] = [new Error('first'), new Error('second'), new Error('other')];

  reportCaughtError(first, { componentStack: 'at Text', errorBoundary: boundary });
  reportCaughtError(second, { componentStack: 'at Text', errorBoundary: boundary });
  reportCaughtError(other, { componentStack: 'at Image', errorBoundary: otherBoundary });

  expect(consoleError.mock.calls).toStrictEqual([
    [first, 'at Text'],
    [other, 'at Image'],
  ]);
});
