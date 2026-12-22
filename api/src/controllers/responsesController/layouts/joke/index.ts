import { z } from 'zod';

import JOKES_DATA from '#resources/constants/responseJokesData.ts';

import type { JokeData } from '../../../../resourceShapes.ts';

import { RESPONSE_TYPE } from '../../../../constants.ts';
import { getImageUrl } from '../../../../utils/files/index.ts';
import { defineLayout } from '../types.ts';

const jokesData: Record<string, JokeData> = JOKES_DATA;

export const joke = defineLayout({
  /** @throws {TypeError} When the resources hold no such joke. */
  build({ joke: id }) {
    const image = jokesData[id];
    if (!image) throw new TypeError(`The resources hold no joke ${id}`);
    const { alt, height, src, width } = image;
    return [{ content: { alt, height, id, src: getImageUrl(src), width }, noScroll: true, type: RESPONSE_TYPE.IMAGE }];
  },
  description:
    'Displays an image with a joke about software development. Call it only when the visitor asks for a joke or something funny.',
  marker: ({ joke: id }) => `<joke(${id})/>`,
  name: 'joke',
  parameters: z.strictObject({
    joke: z
      .enum(Object.keys(jokesData))
      .describe('The image, named after its subject: the closest to the conversation.'),
  }),
});
