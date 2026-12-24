import { useTranslation } from 'react-i18next';

import EventCard from 'src/answers/EventParts/EventCard';
import { usePeriodText } from 'src/answers/EventParts/usePeriodText';
import { useMediaQuery } from 'src/hooks/useMediaQuery';
import { MEDIA } from 'src/styles/breakpoints';
import { joinFacts } from 'src/utils/joinFacts';

import type { DatedEvent } from './timelineItems';

type PeriodCardProps = {
  dated: DatedEvent;
  /** A longer period covers all of its months. */
  isParallel: boolean;
};

/** The card of an event that lasts some months. */
function PeriodCard({ dated: { event, period }, isParallel }: PeriodCardProps) {
  const { t } = useTranslation();
  const isPhone = useMediaQuery(MEDIA.phone);
  const periodText = usePeriodText(event, period);
  // a phone has no room to say it
  const saysParallel = isParallel && !isPhone;

  return (
    <EventCard
      event={event}
      isCompact
      periodText={saysParallel ? joinFacts([periodText, t('in parallel')]) : periodText}
    />
  );
}

export default PeriodCard;
