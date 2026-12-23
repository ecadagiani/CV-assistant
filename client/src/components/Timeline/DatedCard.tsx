import { useTranslation } from 'react-i18next';

import EventCard from 'src/components/Event/EventCard';
import { hasMoreThanCard, toCardSkills } from 'src/components/Event/eventContent';
import EventDetail from 'src/components/Event/EventDetail';
import PlainMarkdown from 'src/components/Markdown/PlainMarkdown';
import { getEventPeriodText } from 'src/utils/eventPeriod';

import type { DatedEvent } from './timelineItems';

type DatedCardProps = {
  /** A longer event covers all of its months, and the card has the room to say it. */
  isParallel: boolean;
  /** A step of one or two months: its card has the room of a date and a title, which opens the rest. */
  isStep: boolean;
} & DatedEvent;

/** An event on the timeline. Its card leaves out the site and the captures, to stay as high as the others. */
function DatedCard({ event, isParallel, isStep, period }: DatedCardProps) {
  const { i18n, t } = useTranslation();
  const periodText = getEventPeriodText(t, i18n.language, period);
  const hasMore = isStep || hasMoreThanCard(event) || !!event.projectLink || !!event.captures?.length;

  return (
    <EventCard
      detail={<EventDetail event={event} />}
      hasMore={hasMore}
      period={isParallel ? `${periodText}\u00A0· ${t('in parallel')}` : periodText}
      skills={toCardSkills(event)}
      text={isStep ? undefined : <PlainMarkdown text={event.summarizedText ?? event.text} />}
      title={event.title}
    />
  );
}

export default DatedCard;
