import type { EventKind } from '@cv-assistant/contract/payloads.ts';

import i18next from 'i18next';
import _ from 'lodash';
import { z } from 'zod';

import TIMELINE_DATA from '#resources/constants/responseTimelineData.ts';

import type { TimelineData, TimelineEventData } from '../../../../resourceShapes.ts';

import { DEFAULT_LANGUAGE } from '../../../../config/index.ts';
import { RESPONSE_TYPE } from '../../../../constants.ts';
import { getImageUrl } from '../../../../utils/files/index.ts';
import { defineLayout } from '../types.ts';
import { getEventKind } from './eventKind.ts';

const timelineData: TimelineData = TIMELINE_DATA;
const eventIds = timelineData.events.map(({ id }) => id);
const eventCategories = _.uniq(timelineData.events.flatMap(({ categories }) => categories));

/** An event ready to send, which keeps the keys the layouts filter on (its categories, its company). */
type BuiltEvent = { kind: EventKind } & TimelineEventData;

/** The timeline of the resources, translated, with the URLs of its images and the kind of its events. */
export function getTimelineData(userLanguage: string | undefined): {
  events: BuiltEvent[];
  params: TimelineData['params'];
} {
  function t(text: string): string {
    return i18next.t(`timeline:${text}`, { lng: userLanguage ?? DEFAULT_LANGUAGE });
  }
  function tSkills(text: string): string {
    return i18next.t(`skills:${text}`, { lng: userLanguage ?? DEFAULT_LANGUAGE });
  }

  return {
    events: timelineData.events.map((event) => {
      return {
        ...event,
        captures: event.captures?.map((capture) => getImageUrl(capture)),
        icon: event.icon ? getImageUrl(event.icon) : undefined,
        iconAlt: event.iconAlt ? t(event.iconAlt) : undefined,
        kind: getEventKind(event.categories),
        skills: event.skills?.map((skill) => ({
          ...skill,
          icon: getImageUrl(skill.icon),
          iconOutlined: skill.iconOutlined ? getImageUrl(skill.iconOutlined) : undefined,
          name: tSkills(skill.name),
          text: skill.text ? t(skill.text) : undefined,
        })),
        summarizedText: event.summarizedText ? t(event.summarizedText) : undefined,
        text: t(event.text),
        title: t(event.title),
        titleLine: event.titleLine ? t(event.titleLine) : undefined,
      };
    }),
    params: timelineData.params,
  };
}

export const timeline = defineLayout({
  build({ categories = [], events: ids = [] }, language) {
    const { events, params } = getTimelineData(language);
    const isWhole = categories.length === 0 && ids.length === 0;
    const shownEvents = events.filter(
      (event) => isWhole || ids.includes(event.id) || _.intersection(event.categories, categories).length > 0,
    );
    return [{ content: { events: shownEvents, params }, noScroll: true, type: RESPONSE_TYPE.TIMELINE }];
  },
  description:
    "Displays Eden's career as a timeline: his jobs, missions, projects, studies and awards, each with its dates and a card to open. Call it when the visitor asks about his career, or about several of its events. It shows the events of the categories given and the events named, or all of them without parameters.",
  marker({ categories = [], events = [] }) {
    const shown = [...categories, ...events];
    return shown.length > 0 ? `<timeline(${shown.join(', ')})/>` : '<timeline_all/>';
  },
  name: 'timeline',
  parameters: z.strictObject({
    categories: z.array(z.enum(eventCategories)).optional(),
    events: z
      .array(z.enum(eventIds))
      .optional()
      .describe('The events that answer the question, when a category is too wide.'),
  }),
});
