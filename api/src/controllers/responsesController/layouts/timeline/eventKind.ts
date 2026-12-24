import type { EventKind } from '@cv-assistant/contract/payloads.ts';

import { EVENT_CATEGORY } from '#resources/constants/responseTimelineData.ts';

/** Work, unless the event is of the school and is neither a job nor a project: an internship is work. */
export function getEventKind(categories: string[]): EventKind {
  const isJobOrProject = categories.includes(EVENT_CATEGORY.COMPANY) || categories.includes(EVENT_CATEGORY.PROJECT);
  return categories.includes(EVENT_CATEGORY.SCHOOL) && !isJobOrProject ? 'study' : 'work';
}
