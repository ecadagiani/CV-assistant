import { createStore } from 'jotai';
import { afterEach, describe, expect, it, vi } from 'vitest';

/** The atoms as a page that opens gets them: they read the storage when their file loads. */
async function openPage() {
  vi.resetModules();
  return { ...(await import('./settings.ts')), store: createStore() };
}

// before the setup of the tests clears the storage
afterEach(() => {
  vi.restoreAllMocks();
});

describe('the settings', () => {
  it('follow the system and let the face move, until the visitor chooses', async () => {
    const { isFaceFrozenState, store, themePreferenceState } = await openPage();

    expect(store.get(themePreferenceState)).toBe('system');
    expect(store.get(isFaceFrozenState)).toBe(false);
  });

  it('are found again by the next page', async () => {
    const { isFaceFrozenState, store, themePreferenceState } = await openPage();
    store.set(themePreferenceState, 'dark');
    store.set(isFaceFrozenState, true);
    // public/theme.js reads the theme by this key, in this form
    expect(localStorage.getItem('theme')).toBe('"dark"');
    expect(localStorage.getItem('isFaceFrozen')).toBe('true');

    const next = await openPage();
    expect(next.store.get(next.themePreferenceState)).toBe('dark');
    expect(next.store.get(next.isFaceFrozenState)).toBe(true);
  });

  it.each(['"sepia"', '3', 'not JSON', 'null'])('ignore %s, which is not one of their values', async (saved) => {
    localStorage.setItem('theme', saved);
    localStorage.setItem('isFaceFrozen', saved);
    const { isFaceFrozenState, store, themePreferenceState } = await openPage();

    expect(store.get(themePreferenceState)).toBe('system');
    expect(store.get(isFaceFrozenState)).toBe(false);
  });

  it('change all the same in a browser that blocks the storage', async () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('Access is denied for this document.', 'SecurityError');
    });
    const { store, themePreferenceState } = await openPage();

    store.set(themePreferenceState, 'light');

    expect(store.get(themePreferenceState)).toBe('light');
  });
});
