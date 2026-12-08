import i18next from 'i18next';
import _ from 'lodash';

import RESPONSE_DATA from '#resources/constants/responsesData.js';

import type { ResponseDefinition } from '../../../resourceShapes.ts';
import type { AnsweredMessage, ChatResponse } from '../types.ts';

import { DEFAULT_LANGUAGE } from '../../../config/index.ts';
import { RESPONSE_TYPE } from '../../../constants.ts';
import { getDocumentUrl, getImageUrl } from '../../../utils/files/index.ts';
import getCanWorkTechnologyResponse from '../canWorkTechnology/index.ts';
import getCompanyExperienceResponse from '../companyExperience/index.ts';
import getDidWorkTechnologyResponse from '../didWorkTechnology/index.ts';
import getJokeImageMessage from '../joke/index.ts';
import getSkillsData from '../skills/index.ts';
import getTimelineMessage from '../timeline/index.ts';

// the resources are JavaScript: TypeScript reads their literals too loosely to check them against the shape
const responsesData = RESPONSE_DATA as Record<string, ResponseDefinition>;

/** Translates a text of the `message` namespace; of several keys, one picked at random. */
function getMessageTranslation(text: string | string[], language: string | undefined, variables = {}): string {
  const selectedText = Array.isArray(text) ? text[_.random(0, text.length - 1)] : text;
  return i18next.t(`message:${String(selectedText)}`, { lng: language ?? DEFAULT_LANGUAGE, ...variables });
}

/**
 * Get response data for a given response key
 * @param key - Response key from RESPONSE_DATA keys
 * @returns The function that builds the responses for a message: from its language, and for the
 *   handlers (technology, company, smalltalk) from what the visitor asked.
 * @throws {Error} If response key is not found in RESPONSE_DATA
 */
export function getResponse(key: string): (message: AnsweredMessage) => ChatResponse[] {
  const definition = responsesData[key];
  if (!definition) {
    throw new Error(`Unknown response key: ${key}`);
  }

  if ('handler' in definition) {
    switch (definition.handler) {
      case 'CAN_WORK_TECHNOLOGY':
        return getCanWorkTechnologyResponse;
      case 'COMPANY_EXPERIENCE':
        return getCompanyExperienceResponse;
      case 'DID_WORK_TECHNOLOGY':
        return getDidWorkTechnologyResponse;
      case 'SMALLTALK':
        return (message) => {
          // the name of a smalltalk intent starts with `smalltalk.`
          const displayName = message.intent?.displayName;
          if (typeof displayName !== 'string') throw new TypeError('A smalltalk response needs the name of its intent');
          const smalltalk = displayName.slice(10);
          return [
            {
              content: i18next.t(`smalltalk:${smalltalk}`, { lng: message.language ?? DEFAULT_LANGUAGE }),
              type: RESPONSE_TYPE.TEXT_RESPONSE,
            },
          ];
        };
    }
  }

  const { responses } = definition;
  return ({ language }) =>
    responses.flatMap((response): ChatResponse | ChatResponse[] => {
      if ('handler' in response) {
        return getJokeImageMessage(language);
      }

      switch (response.type) {
        case RESPONSE_TYPE.FILE: {
          const url = response.content.urlByLanguage[String(language)];
          if (url === undefined)
            throw new TypeError(`The file ${response.content.name} has no URL in ${String(language)}`);
          return {
            content: {
              fileType: response.content.fileType,
              name: response.content.name,
              url: getDocumentUrl(url),
            },
            noScroll: response.noScroll,
            type: RESPONSE_TYPE.FILE,
          };
        }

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
          // a type the resources may hold although the shape forbids it
          throw new Error(`Unknown response type: ${String((response satisfies never as { type: unknown }).type)}`);
      }
    });
}

export default getResponse;
