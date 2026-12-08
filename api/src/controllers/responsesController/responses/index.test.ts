/**
 * getResponse builds the responses of a response id from RESPONSE_DATA (the fixtures here).
 * The text responses and the handlers that read the message (technology, company, smalltalk)
 * are covered through src/chat/middlewares/findTextResponses/index.test.ts.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { RESPONSE_TYPE } from '../../../constants.ts';
import initI18n from '../../../infra/i18n/index.ts';
import { getResponse } from './index.ts';

const IMAGES = 'http://localhost:3000/images';

// lodash.random picks a translation and a joke: always the last one here
const { random } = vi.hoisted(() => ({ random: vi.fn((_lower: number, upper: number) => upper) }));

// two shapes no response of the fixtures has: a multilingual text with a picture, an unknown type
vi.mock('#resources/constants/responsesData.ts', async (importOriginal) => {
  const original = await importOriginal<{ default: Record<string, unknown> }>();
  return {
    ...original,
    default: {
      ...original.default,
      R_TEST_MULTILINGUAL_PICTURE: {
        responses: [
          {
            content: {
              multiLingual: true,
              picture: 'placeholder.png',
              pictureAlt: 'alt_picture_eden',
              translations: ['who_is_eden'],
            },
            type: 'TEXT_WITH_IMAGE',
          },
        ],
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
    expect(responsesOf(RESPONSE_ID.R_WHO_IS_EDEN)[1]).toMatchObject({ content: 'Any other question?' });
    expect(random).toHaveBeenCalledWith(0, 1);
  });

  it('builds an image with its URL and translated alt text', () => {
    expect(responsesOf(RESPONSE_ID.R_LOOKS_LIKE)[1]).toStrictEqual({
      content: {
        alt: 'Placeholder picture',
        height: 1,
        id: 'profile_picture',
        src: `${IMAGES}/placeholder.png`,
        width: 1,
      },
      noScroll: undefined,
      type: RESPONSE_TYPE.IMAGE,
    });
  });

  it('builds a text with a picture', () => {
    expect(responsesOf(RESPONSE_ID.R_WHO_IS_EDEN)[0]).toStrictEqual({
      content: {
        picture: `${IMAGES}/placeholder.png`,
        pictureAlt: 'Placeholder picture',
        text: 'Robin Example is a fictional developer.',
      },
      noScroll: undefined,
      type: RESPONSE_TYPE.TEXT_WITH_IMAGE,
    });
  });

  it('sends both languages of a multilingual text with a picture', () => {
    expect(responsesOf('R_TEST_MULTILINGUAL_PICTURE', 'fr')).toStrictEqual([
      {
        content: {
          picture: `${IMAGES}/placeholder.png`,
          pictureAlt: 'Image de remplacement',
          text: { en: 'Robin Example is a fictional developer.', fr: 'Robin Example est un développeur fictif.' },
        },
        noScroll: undefined,
        type: RESPONSE_TYPE.TEXT_WITH_IMAGE,
      },
    ]);
  });

  it('throws on a response type it does not know', () => {
    expect(() => responsesOf('R_TEST_UNKNOWN_TYPE')).toThrow('Unknown response type: NOT_A_TYPE');
  });

  it('throws on a smalltalk response for a message without intent name', () => {
    expect(() => getResponse(RESPONSE_ID.R_SMALLTALK)({ language: 'en' })).toThrow(
      new TypeError('A smalltalk response needs the name of its intent'),
    );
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
      noScroll: undefined,
      type: RESPONSE_TYPE.SKILLS,
    });
  });

  it('sends the whole timeline, translated, with the image URLs', () => {
    const [, timeline] = responsesOf(RESPONSE_ID.R_TIMELINE) as [unknown, { content: { events: unknown[] } }];

    expect(timeline).toMatchObject({ noScroll: true, type: RESPONSE_TYPE.TIMELINE });
    expect(timeline.content.events).toHaveLength(3);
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
  });

  it('keeps the timeline events of the categories of the response', () => {
    const titles = (responseId: string) =>
      (responsesOf(responseId)[1] as { content: { events: { title: string }[] } }).content.events.map(
        (event) => event.title,
      );

    expect(titles(RESPONSE_ID.R_EXPERIENCES)).toStrictEqual(['Acme Robotics']);
    expect(titles(RESPONSE_ID.R_EXPERIENCE_FREELANCE)).toStrictEqual(['Hackathon award']);
    expect(titles(RESPONSE_ID.R_DEGREE)).toStrictEqual(['Initech School']);
  });

  it('replaces a joke handler with the text before the joke and its image', () => {
    expect(responsesOf(RESPONSE_ID.R_JOKE)).toStrictEqual([
      { content: 'Here is a joke.', noScroll: undefined, type: RESPONSE_TYPE.TEXT_RESPONSE },
      { content: 'Here is a joke.', type: RESPONSE_TYPE.TEXT_RESPONSE },
      {
        content: {
          alt: 'A placeholder image standing in for a programming joke',
          height: 1,
          id: 'placeholder_joke',
          src: `${IMAGES}/placeholder.png`,
          width: 1,
        },
        noScroll: true,
        type: RESPONSE_TYPE.IMAGE,
      },
    ]);
  });
});
