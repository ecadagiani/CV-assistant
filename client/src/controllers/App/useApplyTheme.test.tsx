import { afterEach, describe, expect, it } from 'vitest';

import { renderWithStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { themePreferenceState } from '../../store/settings.ts';
import { useApplyTheme } from './useApplyTheme.ts';

function Page() {
  useApplyTheme();
  return null;
}

/** The media of the two colors that index.html gives to the bars of the browser. */
const media = () => [...document.querySelectorAll('meta')].map((meta) => meta.media);

afterEach(() => {
  document.head.replaceChildren();
});

describe('useApplyTheme', () => {
  it('follows the choice of the visitor, then the system again', () => {
    document.head.innerHTML = `
      <meta name="theme-color" data-scheme="light" />
      <meta name="theme-color" data-scheme="dark" />`;
    renderWithStore(<Page />);
    expect(document.documentElement.dataset['theme']).toBeUndefined();
    expect(media()).toStrictEqual(['(prefers-color-scheme: light)', '(prefers-color-scheme: dark)']);

    setStoreValue(themePreferenceState, 'dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(media()).toStrictEqual(['not all', 'all']);

    setStoreValue(themePreferenceState, 'system');
    expect(document.documentElement.dataset['theme']).toBeUndefined();
    expect(media()).toStrictEqual(['(prefers-color-scheme: light)', '(prefers-color-scheme: dark)']);
  });
});
