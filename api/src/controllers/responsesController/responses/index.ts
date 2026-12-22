import i18next from 'i18next';

import RESPONSE_DATA from '#resources/constants/responsesData.ts';

import type { AnsweredMessage, ChatResponse } from '../types.ts';

import { DEFAULT_LANGUAGE } from '../../../config/index.ts';
import { RESPONSE_TYPE } from '../../../constants.ts';
import getCompanyExperienceResponse from '../companyExperience/index.ts';
import { getTemplateLayout, isLayoutTemplate } from '../templateLayout/index.ts';

/** Translates a text of the `message` namespace. */
function getMessageTranslation(key: string, language: string | undefined): string {
  return i18next.t(`message:${key}`, { lng: language ?? DEFAULT_LANGUAGE });
}

/**
 * Get response data for a given response key
 * @param key - Response key from RESPONSE_DATA keys
 * @returns The function that builds the responses for a message: from its language, and for the
 *   company handler from what the visitor asked.
 * @throws {Error} If response key is not found in RESPONSE_DATA
 */
export function getResponse(key: string): (message: AnsweredMessage) => ChatResponse[] {
  const definition = RESPONSE_DATA[key];
  if (!definition) {
    throw new Error(`Unknown response key: ${key}`);
  }

  if ('handler' in definition) {
    return getCompanyExperienceResponse;
  }

  const { responses } = definition;
  return ({ language }) =>
    responses.flatMap((response): ChatResponse | ChatResponse[] => {
      if (isLayoutTemplate(response)) {
        const { layout, parameters } = getTemplateLayout(response);
        return layout.build(parameters, language);
      }

      switch (response.type) {
        case RESPONSE_TYPE.RESTART:
          return {
            type: RESPONSE_TYPE.RESTART,
          };

        case RESPONSE_TYPE.TEXT_RESPONSE:
          if (response.content.multiLingual) {
            return {
              content: {
                en: getMessageTranslation(response.content.translation, 'en'),
                fr: getMessageTranslation(response.content.translation, 'fr'),
              },
              noScroll: response.noScroll,
              type: RESPONSE_TYPE.TEXT_RESPONSE,
            };
          }
          return {
            content: getMessageTranslation(response.content.translation, language),
            noScroll: response.noScroll,
            type: RESPONSE_TYPE.TEXT_RESPONSE,
          };

        default:
          // a type the resources may hold although the shape forbids it
          throw new Error(`Unknown response type: ${String((response satisfies never as { type: unknown }).type)}`);
      }
    });
}

export default getResponse;
