/** A fictional career as dense as a real one: parallel events, months shared by two of them, and many short steps. */
import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';

/** Any day of the last month of the career, which its ongoing event has reached. */
export const DENSE_TIMELINE_NOW = new Date(2024, 10, 9);

const date = (month: string) => `${month}-01T00:00:00.000Z`;

const TEXT =
  'Alex drew the plants of the island, then wrote the guide that names them, with the help of the keepers who walk ' +
  'there every morning. The ferns, the mosses and the orchids move with the rain, and so does the guide.';

const skills = (names: string) => names.split(' ').map((name) => ({ icon: '', id: name, name }));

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
  timelinePosition: 1,
  title,
  ...rest,
});

const side = { timelinePosition: 0 };
const study = { kind: 'study' } as const;

/** Four steps or more, each less than a year from the next one. */
const FIRST_STEPS = [
  event('bonsai', ['2011-05'], 'A bonsai for the town hall', side),
  event('latin', ['2011-12', '2012-01'], 'Latin of the plants', { ...study, timelinePosition: 2 }),
  event('hedge', ['2012-09'], 'A hedge in the shape of a whale', side),
  event('truffles', ['2013-02'], 'How to walk a truffle pig', { ...study, ...side }),
  event('roof', ['2013-10'], 'Grass on the roof of the school', { timelinePosition: 1 }),
  event('pollen', ['2014-06'], 'A calendar of the pollens', side),
];
const LAST_STEPS = [
  event('nettles', ['2018-03'], 'A shirt of nettles', side),
  event('brambles', ['2018-04'], 'Truce with the brambles', side),
  event('stamps', ['2018-08', '2018-09'], 'Six flowers for the stamps of the island', side),
  event('cactus', ['2019-02'], 'Rescue of the frozen cacti', side),
  event('thistles', ['2019-10'], 'Thistles of the railway', side),
  event('tea', ['2020-02'], 'A tea of forgotten leaves', side),
  event('stage', ['2020-03'], 'A forest for the stage of the theater', side),
  event('labels', ['2020-12', '2021-01'], 'Labels of the public gardens', side),
];

/** In the order of the page: two groups of 6 and 8 steps, 3 steps alone in 2006, 2022 and 2023, and a long time skipped. */
export const DENSE_TIMELINE: TimelineEvent[] = [
  event('herbarium', ['2006-03', '2006-04'], 'A herbarium of the school yard'),
  event('orchard', ['2008-12', '2009-06'], 'Acme Orchards, a season of grafts'),
  event('seeds', ['2009-04', '2010-01'], 'Catalog of the seeds of the valley', side),
  event('nursery', ['2009-10', '2010-11'], 'Globex Nurseries'),
  event('evening', ['2010-02', '2013-07'], 'Evening classes of botany', { ...study, ...side }),
  event('greenhouse', ['2011-01', '2013-06'], 'Greenhouses of the old station'),
  ...FIRST_STEPS,
  event('thesis', ['2013-06', '2015-09'], 'Thesis on the mosses of the north', study),
  event('paths', ['2014-08', '2015-05'], 'Signs of the botanical paths', side),
  event('expedition', ['2015-12', '2016-05'], 'Expedition to the island of ferns'),
  event('mushrooms', ['2016-02', '2016-07'], 'Inventory of the mushrooms of the hill', side),
  event('initech', ['2016-05', '2020-07'], 'Initech Seeds'),
  event('radio', ['2017-03', '2017-08'], 'The weeds of the week, on the radio', side),
  ...LAST_STEPS,
  event('museum', ['2020-09', '2022-01'], 'Museum of the useful plants'),
  event('kiosk', ['2021-07', '2022-01'], 'Kiosk of the medicinal plants', side),
  event('orchids', ['2022-06', '2023-03'], 'Atlas of the wild orchids, in two volumes and a map'),
  event('oak', ['2022-07'], 'The oldest oak, measured again', side),
  { ...event('umbrella', ['2023-04'], 'Umbrella Botanical Garden'), ongoing: true },
  event('talk', ['2023-05'], 'A talk on the plants that travel', side),
  event('maze', ['2023-09', '2024-08'], 'A maze of yews', side),
];
