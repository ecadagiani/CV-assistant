import { useTranslation } from 'react-i18next';

import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';
import type { EventPeriod } from 'src/utils/eventPeriod';

import { getEventPeriodText } from 'src/utils/eventPeriod';

/** When an event took place, and that it was studies, which nothing else says. */
export function usePeriodText(): (event: TimelineEvent, period: EventPeriod) => string {
  const { i18n, t } = useTranslation();
  return ({ kind }, period) => {
    const text = getEventPeriodText(t, i18n.language, period);
    return kind === 'study' ? `${text}\u00A0· ${t('studies')}` : text;
  };
}
