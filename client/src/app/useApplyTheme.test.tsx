import { act, renderHook } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { themePreferenceState } from 'src/store/settings';

import { useApplyTheme } from './useApplyTheme';

beforeEach(() => {
  // as in index.html: one color for the bars of the browser in each theme
  document.head.innerHTML = `
    <meta name="theme-color" data-scheme="light" />
    <meta name="theme-color" data-scheme="dark" />`;
});

afterEach(() => {
  document.head.replaceChildren();
});

describe('useApplyTheme', () => {
  it.each([
    { preference: 'light', theme: 'light' },
    { preference: 'dark', theme: 'dark' },
    { preference: 'system', theme: undefined },
  ] as const)(
    'should set the theme of the page to $theme when the visitor chose "$preference"',
    ({ preference, theme }) => {
      const store = createStore();
      store.set(themePreferenceState, preference);

      renderHook(useApplyTheme, { wrapper: ({ children }) => <Provider store={store}>{children}</Provider> });

      expect(document.documentElement.dataset['theme']).toBe(theme);
    },
  );

  it.each([
    { medias: ['all', 'not all'], preference: 'light' },
    { medias: ['not all', 'all'], preference: 'dark' },
    { medias: ['(prefers-color-scheme: light)', '(prefers-color-scheme: dark)'], preference: 'system' },
  ] as const)('should apply the colors of the bars to $medias when the visitor chose "$preference"', (row) => {
    const store = createStore();
    store.set(themePreferenceState, row.preference);

    renderHook(useApplyTheme, { wrapper: ({ children }) => <Provider store={store}>{children}</Provider> });

    expect([...document.querySelectorAll('meta')].map(({ media }) => media)).toStrictEqual(row.medias);
  });

  it('should follow the system again when the visitor leaves the dark theme for it', () => {
    const store = createStore();
    store.set(themePreferenceState, 'dark');
    renderHook(useApplyTheme, { wrapper: ({ children }) => <Provider store={store}>{children}</Provider> });

    act(() => {
      store.set(themePreferenceState, 'system');
    });

    expect(document.documentElement.dataset['theme']).toBeUndefined();
  });
});
