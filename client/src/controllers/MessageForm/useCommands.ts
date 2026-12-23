import { useAtom, useAtomValue } from 'jotai';
import { useTranslation } from 'react-i18next';

import type { Command } from 'src/components/CommandMenu/menuItems';
import type { ThemePreference } from 'src/constants/theme';

import { useSocket } from 'src/chat/socket/useSocket';
import { useRestart } from 'src/chat/useRestart';
import { LANGUAGES } from 'src/constants/languages';
import { PAYLOADS } from 'src/constants/payloads';
import { THEME_PREFERENCES } from 'src/constants/theme';
import { useMediaQuery } from 'src/hooks/useMediaQuery';
import { chooseLanguage } from 'src/i18n';
import { incognitoState, isChatWaitingState } from 'src/store/chat';
import { isOfflineState } from 'src/store/connection';
import { isFaceFrozenState, themePreferenceState } from 'src/store/settings';

/** What the visitor can do with the page, in the order of the menu. */
export function useCommands(): Command[] {
  const { i18n, t } = useTranslation();
  const [themePreference, setThemePreference] = useAtom(themePreferenceState);
  const [isFaceFrozen, setIsFaceFrozen] = useAtom(isFaceFrozenState);
  const hasReducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const isIncognito = useAtomValue(incognitoState);
  const isOffline = useAtomValue(isOfflineState);
  const isChatWaiting = useAtomValue(isChatWaitingState);
  const { sendDefaultMessage } = useSocket();
  const { restart } = useRestart();

  let noServerReason: string | undefined;
  if (isIncognito) noServerReason = t('read only');
  else if (isOffline) noServerReason = t('offline');

  const themeLabels: Record<ThemePreference, string> = { dark: t('Dark'), light: t('Light'), system: t('Auto') };

  return [
    { disabledReason: noServerReason, glyph: 'restart', id: 'restart', label: t('Start over'), onRun: restart },
    {
      choices: LANGUAGES.map(({ code }) => ({
        id: code,
        isChecked: i18n.language === code,
        label: code.toUpperCase(),
        onChoose: () => {
          chooseLanguage(code);
        },
      })),
      id: 'language',
      label: t('Language'),
    },
    {
      choices: THEME_PREFERENCES.map((preference) => ({
        id: preference,
        isChecked: preference === themePreference,
        label: themeLabels[preference],
        onChoose: () => {
          setThemePreference(preference);
        },
      })),
      id: 'theme',
      label: t('Theme'),
    },
    {
      choices: [false, true].map((isFrozen) => ({
        id: isFrozen ? 'still' : 'moving',
        isChecked: isFrozen === isFaceFrozen,
        label: isFrozen ? t('Still') : t('Moving'),
        onChoose: () => {
          setIsFaceFrozen(isFrozen);
        },
      })),
      disabledReason: hasReducedMotion ? t('still, set by your system') : undefined,
      id: 'face',
      label: t('Face'),
    },
    {
      // the server answers one message at a time
      disabledReason: noServerReason ?? (isChatWaiting ? t('after the answer') : undefined),
      id: 'contact',
      label: t('Write to Eden'),
      onRun: () => {
        sendDefaultMessage({ payload: PAYLOADS.CONTACT_SIMPLE, text: t('Write to Eden') });
      },
    },
  ];
}
