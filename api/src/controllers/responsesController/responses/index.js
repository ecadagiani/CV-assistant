import i18next from 'i18next';
import _ from 'lodash';

import RESPONSE_DATA from '#resources/constants/responsesData.js';

import { RESPONSE_TYPE } from '../../../constants.ts';
import { getDocumentUrl, getImageUrl } from '../../../utils/files/index.ts';
import getCanWorkTechnologyResponse from '../canWorkTechnology/index.js';
import getCompanyExperienceResponse from '../companyExperience/index.js';
import getDidWorkTechnologyResponse from '../didWorkTechnology/index.js';
import getJokeImageMessage from '../joke/index.js';
import getSkillsData from '../skills/index.js';
import getTimelineMessage from '../timeline/index.js';

function getMessageTranslation(text, language, variables = {}) {
  let selectedText = text;
  if (Array.isArray(text)) {
    selectedText = text[_.random(0, text.length - 1)];
  }
  return i18next.t(`message:${selectedText}`, { lng: language, ...variables });
}

/**
 * Get response data for a given response key
 * @param {string} key - Response key from RESPONSE_DATA keys
 * @returns {Function} Function that returns array of response objects based on message/language
 * @throws {Error} If response key is not found in RESPONSE_DATA
 */
export function getResponse(key) {
  if (!RESPONSE_DATA[key]) {
    throw new Error(`Unknown response key: ${key}`);
  }

  const { handler, responses } = RESPONSE_DATA[key];

  switch (handler) {
    case 'CAN_WORK_TECHNOLOGY':
      return (message) => getCanWorkTechnologyResponse(message);
    case 'COMPANY_EXPERIENCE':
      return (message) => getCompanyExperienceResponse(message);
    case 'DID_WORK_TECHNOLOGY':
      return (message) => getDidWorkTechnologyResponse(message);
    case 'SMALLTALK':
      return (message) => {
        const smalltalk = message.intent.displayName.slice(10);
        return [
          {
            content: i18next.t(`smalltalk:${smalltalk}`, { lng: message.language }),
            type: RESPONSE_TYPE.TEXT_RESPONSE,
          },
        ];
      };
    default:
  }

  return (language) =>
    responses
      .map((response) => {
        switch (response.handler) {
          case 'JOKE_IMAGE':
            return getJokeImageMessage(language);
          default:
            break;
        }

        switch (response.type) {
          case RESPONSE_TYPE.FILE:
            return {
              content: {
                fileType: response.content.fileType,
                name: response.content.name,
                url: getDocumentUrl(response.content.urlByLanguage[language]),
              },
              noScroll: response.noScroll,
              type: RESPONSE_TYPE.FILE,
            };

          case RESPONSE_TYPE.IMAGE:
            return {
              content: {
                alt: getMessageTranslation(response.content.alt, language),
                height: response.content.height,
                id: response.content.id,
                src: getImageUrl(response.content.src),
                width: response.content.width,
              },
              noScroll: response.noScroll,
              type: RESPONSE_TYPE.IMAGE,
            };

          case RESPONSE_TYPE.RESTART:
            return {
              type: RESPONSE_TYPE.RESTART,
            };

          case RESPONSE_TYPE.SKILLS:
            return {
              content: getSkillsData(language),
              noScroll: response.noScroll,
              type: RESPONSE_TYPE.SKILLS,
            };

          case RESPONSE_TYPE.TEXT_RESPONSE:
            if (response.content.multiLingual) {
              return {
                content: {
                  en: getMessageTranslation(response.content.translations, 'en'),
                  fr: getMessageTranslation(response.content.translations, 'fr'),
                },
                noScroll: response.noScroll,
                type: RESPONSE_TYPE.TEXT_RESPONSE,
              };
            }
            return {
              content: getMessageTranslation(response.content.translations, language),
              noScroll: response.noScroll,
              type: RESPONSE_TYPE.TEXT_RESPONSE,
            };

          case RESPONSE_TYPE.TEXT_WITH_IMAGE:
            if (response.content.multiLingual) {
              return {
                content: {
                  picture: getImageUrl(response.content.picture),
                  pictureAlt: getMessageTranslation(response.content.pictureAlt, language),
                  text: {
                    en: getMessageTranslation(response.content.translations, 'en'),
                    fr: getMessageTranslation(response.content.translations, 'fr'),
                  },
                },
                noScroll: response.noScroll,
                type: RESPONSE_TYPE.TEXT_WITH_IMAGE,
              };
            }
            return {
              content: {
                picture: getImageUrl(response.content.picture),
                pictureAlt: getMessageTranslation(response.content.pictureAlt, language),
                text: getMessageTranslation(response.content.translations, language),
              },
              noScroll: response.noScroll,
              type: RESPONSE_TYPE.TEXT_WITH_IMAGE,
            };

          case RESPONSE_TYPE.TIMELINE:
            return {
              content: getTimelineMessage(language, response.categories),
              noScroll: response.noScroll,
              type: RESPONSE_TYPE.TIMELINE,
            };

          default:
            throw new Error(`Unknown response type: ${response.type}`);
        }
      })
      .flat();
}

export default getResponse;
