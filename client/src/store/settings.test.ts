import { createStore } from 'jotai';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// the settings read the storage when their file loads: each test loads it again
beforeEach(() => {
  vi.resetModules();
});

describe('themePreferenceState', () => {
  it('should follow the system when the visitor has chosen nothing', async () => {
    const { themePreferenceState } = await import('./settings');

    expect(createStore().get(themePreferenceState)).toBe('system');
  });

  it('should start with the theme that the visitor chose at the last visit', async () => {
    localStorage.setItem('theme', '"dark"');

    const { themePreferenceState } = await import('./settings');

    expect(createStore().get(themePreferenceState)).toBe('dark');
  });

  it.each(['"sepia"', '3', 'null', 'not JSON'])('should follow the system when the browser holds %s', async (saved) => {
    localStorage.setItem('theme', saved);

    const { themePreferenceState } = await import('./settings');

    expect(createStore().get(themePreferenceState)).toBe('system');
  });

  it('should save the choice as public/theme.js reads it', async () => {
    const { themePreferenceState } = await import('./settings');

    createStore().set(themePreferenceState, 'dark');

    expect(localStorage.getItem('theme')).toBe('"dark"');
  });
});

describe('isFaceFrozenState', () => {
  it('should let the face move when the visitor has chosen nothing', async () => {
    const { isFaceFrozenState } = await import('./settings');

    expect(createStore().get(isFaceFrozenState)).toBe(false);
  });

  it('should start with the choice of the last visit', async () => {
    localStorage.setItem('isFaceFrozen', 'true');

    const { isFaceFrozenState } = await import('./settings');

    expect(createStore().get(isFaceFrozenState)).toBe(true);
  });

  it('should save the choice of the visitor', async () => {
    const { isFaceFrozenState } = await import('./settings');

    createStore().set(isFaceFrozenState, true);

    expect(localStorage.getItem('isFaceFrozen')).toBe('true');
  });
});
