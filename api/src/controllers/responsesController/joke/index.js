import i18next from 'i18next';
import _ from 'lodash';

import JOKES_DATA from '#resources/constants/responseJokesData.js';

import { RESPONSE_TYPE } from '../../../constants.ts';
import { getImageUrl } from '../../../utils/files/index.ts';

function getMessageTranslation(text, language) {
  return i18next.t(`message:${text}`, { lng: language });
}

function getJokeImageMessage(language) {
  // select a random joke

  const jokesKeys = Object.keys(JOKES_DATA);
  const randomIndex = _.random(0, jokesKeys.length - 1);
  const randomJoke = JOKES_DATA[jokesKeys[randomIndex]];

  // add a message before the joke, if any
  let messageBefore = [];
  if (randomJoke?.messageBefore) {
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
        id: jokesKeys[randomIndex],
        src: getImageUrl(randomJoke.src),
        width: randomJoke.width,
      },
      noScroll: true,
      type: RESPONSE_TYPE.IMAGE,
    },
  ];
}

export default getJokeImageMessage;
