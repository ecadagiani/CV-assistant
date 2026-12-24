import { useTranslation } from 'react-i18next';

import EventCard from 'src/answers/Event/EventCard';
import { hasMoreThanCard, toCardSkills } from 'src/answers/Event/eventContent';
import EventDetail from 'src/answers/Event/EventDetail';
import { usePeriodText } from 'src/answers/Event/usePeriodText';
import PlainMarkdown from 'src/ui/Markdown/PlainMarkdown';

import type { DatedEvent } from './timelineItems';

type PeriodCardProps = {
  dated: DatedEvent;
  /** A longer period covers all of its months, and the card has the room to say it. */
  isParallel: boolean;
};

/** An event of some months. Its card leaves out the site and the captures, to stay as high as the others. */
function PeriodCard({ dated, isParallel }: PeriodCardProps) {
  const { t } = useTranslation();
  const toPeriodText = usePeriodText();
  const { event, period } = dated;
  const periodText = toPeriodText(event, period);

  return (
    <EventCard
      detail={<EventDetail event={event} />}
      hasMore={hasMoreThanCard(event) || !!event.projectLink || !!event.captures?.length}
      period={isParallel ? `${periodText}\u00A0· ${t('in parallel')}` : periodText}
      skills={toCardSkills(event)}
      text={<PlainMarkdown text={event.summarizedText ?? event.text} />}
      title={event.title}
    />
  );
}

export default PeriodCard;
