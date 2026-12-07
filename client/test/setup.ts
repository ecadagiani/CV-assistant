/**
 * Runs before every test file: no test reaches the network, and each test starts on a blank page.
 */
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';

import i18n from '../src/i18n/index.js';
import { fakeSocket } from './helpers/fakeSocket.ts';

// src/services/socket.js creates its socket on import: every test gets the fake one
vi.mock('socket.io-client', async () => ({ default: (await import('./helpers/fakeSocket.ts')).fakeIo }));

// jsdom has no layout: useComponentHeight only needs the observer to exist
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

beforeEach(async () => {
  await i18n.changeLanguage('en');
});

afterEach(() => {
  cleanup();
  fakeSocket.reset();
  localStorage.clear();
  window.history.replaceState(null, '', '/');
});
