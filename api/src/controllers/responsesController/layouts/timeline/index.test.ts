import { beforeAll, describe, expect, it } from 'vitest';

import { initI18n } from '../../../../infra/i18n.ts';
import { timeline } from './index.ts';

beforeAll(async () => {
  await initI18n();
});

describe('timeline', () => {
  it('should show every event, translated, with its kind and the URLs of its images', () => {
    const responses = timeline.build({}, 'en');

    expect(responses).toMatchObject([
      {
        content: {
          events: [
            { id: 'initech_degree', kind: 'study', title: 'Initech School' },
            {
              captures: ['http://localhost:3000/images/placeholder.png'],
              id: 'acme_robotics_job',
              kind: 'work',
              skills: [{ name: 'JavaScript' }, { name: 'Python' }],
              summarizedText: 'Fictional robots.',
              text: 'Robin built fictional robot dashboards.',
              title: 'Acme Robotics',
            },
            { id: 'hackathon_award', kind: 'work', title: 'Hackathon award' },
            { id: 'globex_mission', kind: 'work', ongoing: true, title: 'Globex mission' },
          ],
          params: { skipMinLength: 2 },
        },
        type: 'TIMELINE',
      },
    ]);
  });

  it.each([
    [{ categories: ['freelance'] }, [{ id: 'hackathon_award' }, { id: 'globex_mission' }]],
    [{ events: ['globex_mission', 'initech_degree'] }, [{ id: 'initech_degree' }, { id: 'globex_mission' }]],
    [{ categories: ['reward'], events: ['initech_degree'] }, [{ id: 'initech_degree' }, { id: 'hackathon_award' }]],
  ])('should show the events of the categories and those named by %j', (parameters, events) => {
    const responses = timeline.build(parameters, 'en');

    expect(responses).toMatchObject([{ content: { events } }]);
  });

  it('should show every event for empty lists', () => {
    const responses = timeline.build({ categories: [], events: [] }, 'en');

    expect(responses).toMatchObject([
      {
        content: {
          events: [
            { id: 'initech_degree' },
            { id: 'acme_robotics_job' },
            { id: 'hackathon_award' },
            { id: 'globex_mission' },
          ],
        },
      },
    ]);
  });

  it.each([{ events: ['not_an_event'] }, { categories: ['not_a_category'] }])(
    'should refuse %j, which the timeline does not hold',
    (parameters) => {
      const { success } = timeline.parametersSchema.safeParse(parameters);

      expect(success).toBe(false);
    },
  );

  it.each([
    ['<timeline_all/>', {}],
    ['<timeline(reward, globex_mission)/>', { categories: ['reward'], events: ['globex_mission'] }],
  ])('should leave %s in the history of the LLM for %j', (marker, parameters) => {
    expect(timeline.marker(parameters)).toBe(marker);
  });
});
