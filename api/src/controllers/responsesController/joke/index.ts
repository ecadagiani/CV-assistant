import i18next from 'i18next';
import _ from 'lodash';

import JOKES_DATA from '#resources/constants/responseJokesData.ts';

import type { JokeData } from '../../../resourceShapes.ts';
import type { ChatResponse } from '../types.ts';

import { DEFAULT_LANGUAGE } from '../../../config/index.ts';
import { RESPONSE_TYPE } from '../../../constants.ts';
import { joke } from '../layouts/joke/index.ts';

const jokesData: Record<string, JokeData> = JOKES_DATA;

/**
 * A joke picked at random, after its text if it has one.
 *
 * @throws {TypeError} When the resources hold no joke.
 */
function getJokeResponse(language: string | undefined): ChatResponse[] {
  const jokeIds = Object.keys(jokesData);
  const id = String(jokeIds[_.random(0, jokeIds.length - 1)]);
  const image = joke.build({ joke: id }, language);

  const messageBefore = jokesData[id]?.messageBefore;
  if (!messageBefore) return image;
  const content = i18next.t(`message:${messageBefore}`, { lng: language ?? DEFAULT_LANGUAGE });
  return [{ content, type: RESPONSE_TYPE.TEXT_RESPONSE }, ...image];
}

export default getJokeResponse;
