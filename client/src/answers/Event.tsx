import { useState } from 'react';

import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';

import { getEventPeriod } from 'src/utils/eventPeriod';

import EventCard from './EventParts/EventCard';
import { usePeriodText } from './EventParts/usePeriodText';

/** A single event of the career: a job, a project or a degree. */
function Event({ event }: { event: TimelineEvent }) {
  const [now] = useState(() => new Date());
  const periodText = usePeriodText(event, getEventPeriod(event, now));

  return <EventCard event={event} periodText={periodText} />;
}

export default Event;
