import { useTranslation } from 'react-i18next';

import { getEventPeriodText } from 'src/utils/eventPeriod';

import type { DatedEvent } from './timelineItems';

/** When an event took place, and that it was studies, which the squares do not say. */
export function usePeriodText(): (dated: DatedEvent) => string {
  const { i18n, t } = useTranslation();
  return ({ event, period }) => {
    const text = getEventPeriodText(t, i18n.language, period);
    return event.kind === 'study' ? `${text}\u00A0· ${t('studies')}` : text;
  };
}
