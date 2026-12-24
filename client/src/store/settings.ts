/** The settings of the visitor. */
import { atomWithStorage, createJSONStorage } from 'jotai/utils';

import type { ThemePreference } from 'src/constants/theme';

import { THEME_PREFERENCES } from 'src/constants/theme';
import { safeLocalStorage } from 'src/utils/safeLocalStorage';

/** A setting that the browser keeps from one visit to the next. A saved value that is not one of `values` is ignored. */
function savedSetting<Value>(key: string, initialValue: Value, values: readonly Value[]) {
  const storage = createJSONStorage<Value>(() => safeLocalStorage);
  const getItem = (): Value => {
    const saved = storage.getItem(key, initialValue);
    return values.includes(saved) ? saved : initialValue;
  };
  // read before the first render, or the page would flash the initial value
  return atomWithStorage<Value>(key, initialValue, { ...storage, getItem }, { getOnInit: true });
}

/** public/theme.js reads this key too. */
export const themePreferenceState = savedSetting<ThemePreference>('theme', 'system', THEME_PREFERENCES);

/** Whether the visitor stopped the movements of the head. */
export const isFaceFrozenState = savedSetting('isFaceFrozen', false, [false, true]);
