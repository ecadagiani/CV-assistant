/** A head that draws nothing, for a test to read what the page tells it: the test file mocks src/head with it. */
import type { createHead } from '../../src/headEngine';
import type { HeadInput } from '../../src/headEngine/types';

let input: HeadInput | null = null;

/** What the page told the head last; null while there is no head. */
export const lastInput = () => input;

export const watchedHead = {
  createHead: (() => ({
    destroy: () => {
      input = null;
    },
    update: (next) => {
      input = next;
    },
  })) satisfies typeof createHead,
};
