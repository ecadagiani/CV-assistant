/**
 * Runs before every test file: no test reaches the network, and each test starts on a blank page.
 */
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';

import i18n from '../src/i18n';
import { installModalDialogs } from './helpers/dialog';
import { fakeSocket } from './helpers/fakeSocket';
import { FakeIntersectionObserver } from './helpers/intersectionObserver';
import { fakeMatchMedia, matchQueries } from './helpers/matchMedia';

// src/services/socket.ts creates its socket on import: every test gets the fake one
vi.mock('socket.io-client', async () => ({ default: (await import('./helpers/fakeSocket')).fakeIo }));

// jsdom has no layout: the hooks that observe a size only need the observer to exist
class NoopResizeObserver {
  disconnect(): void {
    /* no layout in jsdom */
  }
  observe(): void {
    /* no layout in jsdom */
  }
  unobserve(): void {
    /* no layout in jsdom */
  }
}
vi.stubGlobal('ResizeObserver', NoopResizeObserver);
vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
Element.prototype.scrollIntoView = () => undefined; // no layout in jsdom
vi.stubGlobal('matchMedia', fakeMatchMedia);
installModalDialogs();

beforeEach(async () => {
  await i18n.changeLanguage('en');
});

afterEach(() => {
  cleanup();
  fakeSocket.reset();
  matchQueries();
  localStorage.clear();
  window.history.replaceState(null, '', '/');
});
