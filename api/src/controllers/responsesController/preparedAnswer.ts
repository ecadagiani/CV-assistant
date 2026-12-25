import RESPONSE_DATA from '#resources/constants/responsesData.ts';

import type { ResponseTemplate } from '../../resourceShapes.ts';
import type { AnsweredMessage, ChatResponse } from './types.ts';

import { RESPONSE_TYPE } from '../../constants.ts';
import { buildCompanyAnswer } from './companyAnswer.ts';
import { getMessageTranslation } from './messageTranslation.ts';
import { getTemplateLayout, isLayoutTemplate } from './templateLayout.ts';

/** Builds the prepared answer that a response id names, in the language of the message. */
export function buildPreparedAnswer(responseId: string, message: AnsweredMessage): ChatResponse[] {
  const definition = RESPONSE_DATA[responseId];
  if (!definition) throw new Error(`Unknown response id: ${responseId}`);

  if ('handler' in definition) return buildCompanyAnswer(message);
  return definition.responses.flatMap((template) => fillTemplate(template, message.language));
}

function fillTemplate(template: ResponseTemplate, language: string | undefined): ChatResponse | ChatResponse[] {
  if (isLayoutTemplate(template)) {
    const { layout, parameters } = getTemplateLayout(template);
    return layout.build(parameters, language);
  }

  switch (template.type) {
    case RESPONSE_TYPE.RESTART:
      return { type: RESPONSE_TYPE.RESTART };

    case RESPONSE_TYPE.TEXT_RESPONSE: {
      const { multiLingual, translation } = template.content;
      return {
        content: multiLingual
          ? { en: getMessageTranslation(translation, 'en'), fr: getMessageTranslation(translation, 'fr') }
          : getMessageTranslation(translation, language),
        type: RESPONSE_TYPE.TEXT_RESPONSE,
      };
    }

    default:
      // the resources are private data: they may hold a type that their shape forbids
      throw new Error(`Unknown response template: ${JSON.stringify(template satisfies never)}`);
  }
}
