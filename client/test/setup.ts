/** Runs before each test file: gives jsdom what it lacks of a browser, and each test a blank page. */
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';

import i18n from '../src/i18n';
import { installModalDialogs } from './helpers/dialog';
import { fakeMatchMedia, matchQueries } from './helpers/matchMedia';

// jsdom has no layout: what watches it or scrolls it only needs to exist
class IdleObserver {
  disconnect = () => undefined;
  observe = () => undefined;
  unobserve = () => undefined;
}
vi.stubGlobal('IntersectionObserver', IdleObserver);
vi.stubGlobal('ResizeObserver', IdleObserver);
Element.prototype.scrollIntoView = () => undefined;

vi.stubGlobal('matchMedia', fakeMatchMedia);
installModalDialogs();

beforeEach(async () => {
  await i18n.changeLanguage('en');
});

afterEach(() => {
  cleanup();
  matchQueries();
  localStorage.clear();
  window.history.replaceState(null, '', '/');
});
