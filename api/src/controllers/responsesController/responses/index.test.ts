/**
 * getResponse builds the responses of a response id from RESPONSE_DATA (the fixtures here).
 * The text responses and the company handler, which reads the message,
 * are covered through src/chat/middlewares/findTextResponses/index.test.ts.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { RESPONSE_TYPE } from '../../../constants.ts';
import initI18n from '../../../infra/i18n/index.ts';
import { getResponse } from './index.ts';

const IMAGES = 'http://localhost:3000/images';

// lodash.random picks a translation: always the last one here
const { random } = vi.hoisted(() => ({ random: vi.fn((_lower: number, upper: number) => upper) }));

// two shapes no response of the fixtures has: a text picked among several, an unknown type
vi.mock('#resources/constants/responsesData.ts', async (importOriginal) => {
  const original = await importOriginal<{ default: Record<string, unknown> }>();
  return {
    ...original,
    default: {
      ...original.default,
      R_TEST_SEVERAL_TRANSLATIONS: {
        responses: [{ content: { translations: ['hobbies', 'summary'] }, type: 'TEXT_RESPONSE' }],
      },
      R_TEST_UNKNOWN_TYPE: { responses: [{ type: 'NOT_A_TYPE' }] },
    },
  };
});
vi.mock('lodash', async (importOriginal) => {
  const lodash = await importOriginal<{ default: object }>();
  return { default: { ...lodash.default, random } };
});

beforeAll(async () => {
  await initI18n();
});

function responsesOf(responseId: string, language = 'en'): unknown[] {
  return getResponse(responseId)({ language });
}

describe('getResponse', () => {
  it('throws on a response id missing from RESPONSE_DATA', () => {
    expect(() => getResponse('R_NOT_AN_ID')).toThrow('Unknown response key: R_NOT_AN_ID');
  });

  it('picks one of the translations with lodash.random', () => {
    expect(responsesOf('R_TEST_SEVERAL_TRANSLATIONS')).toMatchObject([
      { content: 'Robin Example builds fictional software.' },
    ]);
    expect(random).toHaveBeenCalledWith(0, 1);
  });

  it('throws on a response type it does not know', () => {
    expect(() => responsesOf('R_TEST_UNKNOWN_TYPE')).toThrow('Unknown response type: NOT_A_TYPE');
  });

  it('throws on a file without URL in the language of the message', () => {
    expect(() => responsesOf(RESPONSE_ID.R_PDF_VERSION, 'de')).toThrow(TypeError);
  });

  it('sends a restart without content', () => {
    expect(responsesOf(RESPONSE_ID.R_RESTART)).toStrictEqual([
      { content: "Let's start again.", noScroll: undefined, type: RESPONSE_TYPE.TEXT_RESPONSE },
      { type: RESPONSE_TYPE.RESTART },
    ]);
  });

  it('builds the skills grid with translated names and image URLs', () => {
    expect(responsesOf(RESPONSE_ID.R_SKILLS)[1]).toStrictEqual({
      content: [
        {
          key: 'languages',
          links: [],
          skills: {
            A1: { item: { highlight: true, image: `${IMAGES}/icons/javascript.png`, name: 'JavaScript', score: 5 } },
            B1: {
              item: { image: `${IMAGES}/icons/python.png`, name: 'Python', score: 3, tooltipText: 'Used for scripts' },
              variant: { image: `${IMAGES}/icons/php.png`, name: 'PHP', score: 2 },
            },
          },
        },
      ],
      type: RESPONSE_TYPE.SKILLS,
    });
  });

  it('sends the whole timeline, translated, with the image URLs', () => {
    const [, timeline] = responsesOf(RESPONSE_ID.R_TIMELINE) as [unknown, { content: { events: unknown[] } }];

    expect(timeline).toMatchObject({ noScroll: true, type: RESPONSE_TYPE.TIMELINE });
    expect(timeline.content.events).toHaveLength(4);
    expect(timeline.content.events[1]).toMatchObject({
      captures: [`${IMAGES}/placeholder.png`],
      icon: `${IMAGES}/icons/acme.png`,
      iconAlt: 'Company icon',
      skills: [
        { icon: `${IMAGES}/icons/javascript.png`, iconOutlined: undefined, name: 'JavaScript', text: undefined },
        { icon: `${IMAGES}/icons/python.png`, name: 'Python' },
      ],
      summarizedText: 'Fictional robots.',
      text: 'Robin built fictional robot dashboards.',
      title: 'Acme Robotics',
      titleLine: undefined,
    });
    expect(timeline.content.events[3]).toMatchObject({ ongoing: true, title: 'Globex mission' });
    expect(timeline.content.events[3]).not.toHaveProperty('end');
  });

  it('keeps the timeline events of the categories of the response', () => {
    const titles = (responseId: string) =>
      (responsesOf(responseId)[1] as { content: { events: { title: string }[] } }).content.events.map(
        (event) => event.title,
      );

    expect(titles(RESPONSE_ID.R_EXPERIENCES)).toStrictEqual(['Acme Robotics']);
    expect(titles(RESPONSE_ID.R_EXPERIENCE_FREELANCE)).toStrictEqual(['Hackathon award', 'Globex mission']);
    expect(titles(RESPONSE_ID.R_DEGREE)).toStrictEqual(['Initech School']);
  });
});
