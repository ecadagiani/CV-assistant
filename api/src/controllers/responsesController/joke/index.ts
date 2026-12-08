import i18next from 'i18next';
import _ from 'lodash';

import JOKES_DATA from '#resources/constants/responseJokesData.ts';

import type { JokeData } from '../../../resourceShapes.ts';
import type { ChatResponse } from '../types.ts';

import { DEFAULT_LANGUAGE } from '../../../config/index.ts';
import { RESPONSE_TYPE } from '../../../constants.ts';
import { getImageUrl } from '../../../utils/files/index.ts';

const jokesData: Record<string, JokeData> = JOKES_DATA;

function getMessageTranslation(text: string, language: string | undefined): string {
  return i18next.t(`message:${text}`, { lng: language ?? DEFAULT_LANGUAGE });
}

/** @throws {TypeError} When the resources hold no joke. */
function getJokeImageMessage(language: string | undefined): ChatResponse[] {
  // select a random joke

  const jokeIds = Object.keys(jokesData);
  const jokeId = jokeIds[_.random(0, jokeIds.length - 1)];
  const randomJoke = jokeId === undefined ? undefined : jokesData[jokeId];
  if (jokeId === undefined || !randomJoke) throw new TypeError('The resources hold no joke');

  // add a message before the joke, if any
  let messageBefore: ChatResponse[] = [];
  if (randomJoke.messageBefore) {
    messageBefore = [
      {
        content: getMessageTranslation(randomJoke.messageBefore, language),
        type: RESPONSE_TYPE.TEXT_RESPONSE,
      },
    ];
  }

  return [
    ...messageBefore,
    {
      content: {
        alt: randomJoke.alt,
        height: randomJoke.height,
        id: jokeId,
        src: getImageUrl(randomJoke.src),
        width: randomJoke.width,
      },
      noScroll: true,
      type: RESPONSE_TYPE.IMAGE,
    },
  ];
}

export default getJokeImageMessage;
