/**
 * The media queries of the page, which jsdom does not have. test/setup.ts installs this one: no query matches, until a
 * test says which ones do.
 */
import { act } from '@testing-library/react';

let matchingQueries: readonly string[] = [];
const changes = new EventTarget();

export const fakeMatchMedia = (query: string) => ({
  addEventListener: changes.addEventListener.bind(changes),
  get matches() {
    return matchingQueries.includes(query);
  },
  media: query,
  removeEventListener: changes.removeEventListener.bind(changes),
});

/** Makes these queries match, and no other. The components that follow a query learn it, as in a browser. */
export function matchQueries(...queries: string[]): void {
  matchingQueries = queries;
  act(() => {
    changes.dispatchEvent(new Event('change'));
  });
}
