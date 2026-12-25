import type { EventKind } from '@cv-assistant/contract/payloads.ts';

import i18next from 'i18next';
import _ from 'lodash';
import { z } from 'zod';

import TIMELINE_DATA from '#resources/constants/responseTimelineData.ts';

import type { TimelineData, TimelineEventData } from '../../../../resourceShapes.ts';

import { DEFAULT_LANGUAGE } from '../../../../config.ts';
import { RESPONSE_TYPE } from '../../../../constants.ts';
import { getImageUrl } from '../../../../utils/files.ts';
import { defineLayout } from '../types.ts';
import { getEventKind } from './eventKind.ts';

const timelineData: TimelineData = TIMELINE_DATA;
const eventIds = timelineData.events.map(({ id }) => id);
const eventCategories = _.uniq(timelineData.events.flatMap(({ categories }) => categories));

/** An event ready to send, which keeps the keys that the layouts filter on: its categories and its company. */
type BuiltEvent = { kind: EventKind } & TimelineEventData;

/** The events of the career, translated, with their kind and the URLs of their images. */
export function getTimelineEvents(language: string | undefined): BuiltEvent[] {
  const t = i18next.getFixedT(language ?? DEFAULT_LANGUAGE, 'timeline');
  const tSkill = i18next.getFixedT(language ?? DEFAULT_LANGUAGE, 'skills');
  return timelineData.events.map((event) => ({
    ...event,
    captures: event.captures?.map((capture) => getImageUrl(capture)),
    kind: getEventKind(event.categories),
    skills: event.skills?.map((skill) => ({
      ...skill,
      name: tSkill(skill.name),
      text: skill.text ? t(skill.text) : undefined,
    })),
    summarizedText: event.summarizedText ? t(event.summarizedText) : undefined,
    text: t(event.text),
    title: t(event.title),
  }));
}

export const timeline = defineLayout({
  build({ categories = [], events: ids = [] }, language) {
    const isWhole = categories.length === 0 && ids.length === 0;
    const events = getTimelineEvents(language).filter(
      (event) => isWhole || ids.includes(event.id) || _.intersection(event.categories, categories).length > 0,
    );
    return [{ content: { events, params: timelineData.params }, type: RESPONSE_TYPE.TIMELINE }];
  },
  description:
    "Displays Eden's career as a timeline: his jobs, missions, projects, studies and awards, each with its dates and a card to open. Call it when the visitor asks about his career, or about several of its events. It shows the events of the categories given and the events named, or all of them without parameters.",
  marker({ categories = [], events = [] }) {
    const shown = [...categories, ...events];
    return shown.length > 0 ? `<timeline(${shown.join(', ')})/>` : '<timeline_all/>';
  },
  name: 'timeline',
  parametersSchema: z.strictObject({
    categories: z.array(z.enum(eventCategories)).optional(),
    events: z
      .array(z.enum(eventIds))
      .optional()
      .describe('The events that answer the question, when a category is too wide.'),
  }),
});
