import { atomWithStorage, createJSONStorage } from 'jotai/utils';

import type { ThemePreference } from 'src/constants/theme';

import { THEME_PREFERENCES } from 'src/constants/theme';
import { safeLocalStorage } from 'src/utils/safeLocalStorage';

/** A place in the local storage for a setting that can only be one of `values`: anything else found there is ignored. */
function settingStorage<Value>(values: readonly Value[]) {
  const storage = createJSONStorage<Value>(() => safeLocalStorage);
  return {
    ...storage,
    getItem(key: string, initialValue: Value): Value {
      const saved = storage.getItem(key, initialValue);
      return values.includes(saved) ? saved : initialValue;
    },
  };
}

// The settings of the visitor. Read before the first render (getOnInit), so that the page never shows another choice.

/** Also read by public/theme.js, which knows this key and these values. */
export const themePreferenceState = atomWithStorage<ThemePreference>(
  'theme',
  'system',
  settingStorage(THEME_PREFERENCES),
  { getOnInit: true },
);

/** Whether the face stands still. */
export const isFaceFrozenState = atomWithStorage('isFaceFrozen', false, settingStorage([false, true]), {
  getOnInit: true,
});
