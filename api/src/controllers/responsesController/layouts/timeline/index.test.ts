import { beforeAll, describe, expect, it } from 'vitest';

import type { ChatResponse } from '../../types.ts';

import { RESPONSE_TYPE } from '../../../../constants.ts';
import initI18n from '../../../../infra/i18n/index.ts';
import { timeline } from './index.ts';

beforeAll(async () => {
  await initI18n();
});

/** The events that a timeline shows. */
function eventsOf([response]: ChatResponse[]) {
  if (response?.type !== RESPONSE_TYPE.TIMELINE) throw new TypeError('Not a timeline');
  return response.content.events;
}

describe('timeline', () => {
  it.each([
    [{}, ['initech_degree', 'acme_robotics_job', 'hackathon_award', 'globex_mission']],
    [{ categories: [], events: [] }, ['initech_degree', 'acme_robotics_job', 'hackathon_award', 'globex_mission']],
    [{ categories: ['freelance'] }, ['hackathon_award', 'globex_mission']],
    [{ events: ['globex_mission', 'initech_degree'] }, ['initech_degree', 'globex_mission']],
    [{ categories: ['reward'], events: ['initech_degree'] }, ['initech_degree', 'hackathon_award']],
  ])('shows the events of the categories and those named by %j', (parameters, expected) => {
    expect(eventsOf(timeline.build(parameters, 'en')).map(({ id }) => id)).toStrictEqual(expected);
  });

  it('tells the studies from the work', () => {
    expect(eventsOf(timeline.build({}, 'en')).map(({ id, kind }) => [id, kind])).toStrictEqual([
      ['initech_degree', 'study'],
      ['acme_robotics_job', 'work'],
      ['hackathon_award', 'work'],
      ['globex_mission', 'work'],
    ]);
  });

  it('refuses an event or a category that the timeline does not hold', () => {
    expect(timeline.parameters.safeParse({ events: ['not_an_event'] }).success).toBe(false);
    expect(timeline.parameters.safeParse({ categories: ['not_a_category'] }).success).toBe(false);
  });

  it('names in its marker what it shows', () => {
    expect(timeline.marker({})).toBe('<timeline_all/>');
    expect(timeline.marker({ categories: ['reward'], events: ['globex_mission'] })).toBe(
      '<timeline(reward, globex_mission)/>',
    );
  });
});
