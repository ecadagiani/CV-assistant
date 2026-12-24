import { useAtom, useAtomValue } from 'jotai';
import { useTranslation } from 'react-i18next';

import type { ThemePreference } from 'src/constants/theme';

import { useConversationActions } from 'src/chat/connection/useConversationActions';
import { LANGUAGES } from 'src/constants/languages';
import { PAYLOADS } from 'src/constants/payloads';
import { THEME_PREFERENCES } from 'src/constants/theme';
import { useReducedMotion } from 'src/hooks/useReducedMotion';
import { chooseLanguage } from 'src/i18n';
import { isSendingBlockedState } from 'src/store/answer';
import { isOfflineState } from 'src/store/connection';
import { isFaceFrozenState, themePreferenceState } from 'src/store/settings';
import { isReadOnlyState } from 'src/store/urlFlags';

import type { Choice, Command } from './menuItems';

type Setting<Id extends string> = {
  /** The id of the choice in use. */
  current: string;
  onChoose: (id: Id) => void;
  options: { id: Id; label: string }[];
};

const toChoices = <Id extends string>({ current, onChoose, options }: Setting<Id>): Choice[] =>
  options.map(({ id, label }) => ({
    id,
    isChecked: id === current,
    label,
    onChoose: () => {
      onChoose(id);
    },
  }));

/** What the visitor can do with the page, in the order of the menu. */
export function useCommands(): Command[] {
  const { i18n, t } = useTranslation();
  const [themePreference, setThemePreference] = useAtom(themePreferenceState);
  const [isFaceFrozen, setIsFaceFrozen] = useAtom(isFaceFrozenState);
  const hasReducedMotion = useReducedMotion();
  const isReadOnly = useAtomValue(isReadOnlyState);
  const isOffline = useAtomValue(isOfflineState);
  const isSendingBlocked = useAtomValue(isSendingBlockedState);
  const { restart, sendDefaultMessage } = useConversationActions();

  let noServerReason: string | undefined;
  if (isReadOnly) noServerReason = t('read only');
  else if (isOffline) noServerReason = t('offline');

  const themeLabels: Record<ThemePreference, string> = { dark: t('Dark'), light: t('Light'), system: t('Auto') };

  return [
    { disabledReason: noServerReason, glyph: 'restart', id: 'restart', label: t('Start over'), onRun: restart },
    {
      choices: toChoices({
        current: i18n.language,
        onChoose: chooseLanguage,
        options: LANGUAGES.map(({ code }) => ({ id: code, label: code.toUpperCase() })),
      }),
      id: 'language',
      label: t('Language'),
    },
    {
      choices: toChoices({
        current: themePreference,
        onChoose: setThemePreference,
        options: THEME_PREFERENCES.map((id) => ({ id, label: themeLabels[id] })),
      }),
      id: 'theme',
      label: t('Theme'),
    },
    {
      choices: toChoices({
        current: isFaceFrozen ? 'still' : 'moving',
        onChoose: (id) => {
          setIsFaceFrozen(id === 'still');
        },
        options: [
          { id: 'moving', label: t('Moving') },
          { id: 'still', label: t('Still') },
        ],
      }),
      disabledReason: hasReducedMotion ? t('still, set by your system') : undefined,
      id: 'face',
      label: t('Face'),
    },
    {
      // the server answers one message at a time
      disabledReason: noServerReason ?? (isSendingBlocked ? t('after the answer') : undefined),
      id: 'contact',
      label: t('Write to Eden'),
      onRun: () => {
        sendDefaultMessage({ payload: PAYLOADS.CONTACT_SIMPLE, text: t('Write to Eden') });
      },
    },
  ];
}
