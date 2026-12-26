/** A fictional career as dense as a real one: a chat that answers with it, and where it is on the page. */
import type { Page } from '@playwright/test';

import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';

import type { FakeApi } from './fakeApi.ts';

import { DATE } from '../../test/helpers/textMessages.ts';
import { startOneAnswerApi } from './oneAnswerApi.ts';

/** A day of the last month of the career, which has an event that still goes on. */
export const DENSE_TIMELINE_NOW = new Date(2024, 10, 9);

const date = (month: string) => `${month}-01T00:00:00.000Z`;

const TEXT =
  'Alex drew the plants of the island, then wrote the guide that names them, with the help of the keepers who walk ' +
  'there every morning. The ferns, the mosses and the orchids move with the rain, and so does the guide.';

const skills = (names: string) => names.split(' ').map((name) => ({ id: name, name }));

const event = (
  id: string,
  [start, end]: [start: string, end?: string],
  title: string,
  rest: Partial<TimelineEvent> = {},
): TimelineEvent => ({
  end: end && date(end),
  id,
  skills: skills('Botany Drawing Grafting'),
  start: date(start),
  text: TEXT,
  title,
  ...rest,
});

const study = { kind: 'study' } as const;

// the timeline puts in one list the short steps that start less than a year apart
const FIRST_STEPS = [
  event('bonsai', ['2011-05'], 'A bonsai for the town hall'),
  event('latin', ['2011-12', '2012-01'], 'Latin of the plants', study),
  event('hedge', ['2012-09'], 'A hedge in the shape of a whale'),
  event('truffles', ['2013-02'], 'How to walk a truffle pig', study),
  event('roof', ['2013-10'], 'Grass on the roof of the school'),
  event('pollen', ['2014-06'], 'A calendar of the pollens'),
];
const LAST_STEPS = [
  event('nettles', ['2018-03'], 'A shirt of nettles'),
  event('brambles', ['2018-04'], 'Truce with the brambles'),
  event('stamps', ['2018-08', '2018-09'], 'Six flowers for the stamps of the island'),
  event('cactus', ['2019-02'], 'Rescue of the frozen cacti'),
  event('thistles', ['2019-10'], 'Thistles of the railway'),
  event('tea', ['2020-02'], 'A tea of forgotten leaves'),
  event('stage', ['2020-03'], 'A forest for the stage of the theater'),
  event('labels', ['2020-12', '2021-01'], 'Labels of the public gardens'),
];

/** 16 long events, four lists of 1, 6, 8 and 2 short steps, and two empty stretches that the timeline skips. */
export const DENSE_TIMELINE: TimelineEvent[] = [
  event('herbarium', ['2006-03', '2006-04'], 'A herbarium of the school yard'),
  event('orchard', ['2008-12', '2009-06'], 'Acme Orchards, a season of grafts'),
  event('seeds', ['2009-04', '2010-01'], 'Catalog of the seeds of the valley'),
  event('nursery', ['2009-10', '2010-11'], 'Globex Nurseries'),
  event('evening', ['2010-02', '2013-07'], 'Evening classes of botany', study),
  event('greenhouse', ['2011-01', '2013-06'], 'Greenhouses of the old station'),
  ...FIRST_STEPS,
  event('thesis', ['2013-06', '2015-09'], 'Thesis on the mosses of the north', study),
  event('paths', ['2014-08', '2015-05'], 'Signs of the botanical paths'),
  event('expedition', ['2015-12', '2016-05'], 'Expedition to the island of ferns'),
  event('mushrooms', ['2016-02', '2016-07'], 'Inventory of the mushrooms of the hill'),
  event('initech', ['2016-05', '2020-07'], 'Initech Seeds'),
  event('radio', ['2017-03', '2017-08'], 'The weeds of the week, on the radio'),
  ...LAST_STEPS,
  event('museum', ['2020-09', '2022-01'], 'Museum of the useful plants'),
  event('kiosk', ['2021-07', '2022-01'], 'Kiosk of the medicinal plants'),
  event('orchids', ['2022-06', '2023-03'], 'Atlas of the wild orchids, in two volumes and a map'),
  event('oak', ['2022-07'], 'The oldest oak, measured again'),
  { ...event('umbrella', ['2023-04'], 'Umbrella Botanical Garden'), ongoing: true },
  event('talk', ['2023-05'], 'A talk on the plants that travel'),
  event('maze', ['2023-09', '2024-08'], 'A maze of yews'),
];

export const startTimelineApi = (events: TimelineEvent[] = DENSE_TIMELINE): Promise<FakeApi> =>
  startOneAnswerApi({ content: { events }, date: DATE, id: 'timeline', type: 'TIMELINE' });

export const timeline = (page: Page) => page.getByRole('region', { name: 'Career, most recent first' });
