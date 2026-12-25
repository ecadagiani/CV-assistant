import { useTranslation } from 'react-i18next';

import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';
import type { EventPeriod } from 'src/utils/eventPeriod';

import { getEventPeriodText } from 'src/utils/eventPeriod';
import { joinFacts } from 'src/utils/joinFacts';

/** When an event took place, such as "Jan 2020 – Mar 2021 · 1 year and 3 months · studies". */
export function usePeriodText({ kind }: TimelineEvent, period: EventPeriod): string {
  const { i18n, t } = useTranslation();
  const text = getEventPeriodText(t, i18n.language, period);
  return kind === 'study' ? joinFacts([text, t('studies')]) : text;
}
