import _ from 'lodash';
import { z } from 'zod';

import TIMELINE_DATA from '#resources/constants/responseTimelineData.ts';

import type { TimelineData, TimelineEventData } from '../../../../resourceShapes.ts';

import { RESPONSE_TYPE } from '../../../../constants.ts';
import { getTimelineData } from '../timeline/index.ts';
import { defineLayout } from '../types.ts';

const timelineData: TimelineData = TIMELINE_DATA;

/** Whether the event has a card, which the experience of its company shows. */
export function hasCompanyCard(event: TimelineEventData): boolean {
  return !!event.entityCompany && event.withEventDetail === true;
}

const companies = _.uniq(timelineData.events.filter(hasCompanyCard).map((event) => String(event.entityCompany)));

export const companyExperience = defineLayout({
  build: ({ company }, language) =>
    getTimelineData(language)
      .events.filter((event) => event.entityCompany === company && hasCompanyCard(event))
      .map((event) => ({ content: event, noScroll: true, type: RESPONSE_TYPE.EVENT })),
  description:
    'Displays what Eden did at one company or school, as cards: the dates, the work and the technologies of each stay. Call it when the visitor asks about one of these places.',
  marker: ({ company }) => `<company_experience(${company})/>`,
  name: 'company_experience',
  parameters: z.strictObject({ company: z.enum(companies).describe('The company or the school.') }),
});
