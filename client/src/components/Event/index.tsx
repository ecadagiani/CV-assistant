import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';

import MessageEvent from 'src/components/MessageEvent';

/** A step of a career: a job, a project or a degree. */
function Event({ event }: { event: TimelineEvent }) {
  return <MessageEvent event={event} />;
}

export default Event;
