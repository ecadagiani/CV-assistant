import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';

import PlainMarkdown from 'src/components/Markdown/PlainMarkdown';
import { getEventPeriod, getEventPeriodText } from 'src/utils/eventPeriod';

import EventCard from './EventCard';
import { hasMoreThanCard, toCardSkills } from './eventContent';
import EventDetail from './EventDetail';

/** A step of a career: a job, a project or a degree. */
function Event({ event }: { event: TimelineEvent }) {
  const { i18n, t } = useTranslation();
  const [now] = useState(() => new Date());

  return (
    <EventCard
      captures={event.captures}
      detail={<EventDetail event={event} />}
      hasMore={hasMoreThanCard(event)}
      period={getEventPeriodText(t, i18n.language, getEventPeriod(event, now))}
      projectLink={event.projectLink}
      skills={toCardSkills(event)}
      text={<PlainMarkdown text={event.summarizedText ?? event.text} />}
      title={event.title}
    />
  );
}

export default Event;
