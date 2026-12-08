import i18next from 'i18next';

import { TECHNOLOGY_ENTITY } from '#resources/constants/entity.js';

import type { TechnologyEntityData } from '../../../resourceShapes.ts';
import type { AnsweredMessage, ChatResponse } from '../types.ts';

import { DEFAULT_LANGUAGE } from '../../../config/index.ts';
import { RESPONSE_TYPE, TECH_PROFICIENCY } from '../../../constants.ts';
import { getEntityValue } from '../../nluController/index.ts';

const technologyEntity: TechnologyEntityData = TECHNOLOGY_ENTITY;

function getMessageTranslation(text: string, language: string | undefined, variables = {}): string {
  return i18next.t(`message:${text}`, { lng: language ?? DEFAULT_LANGUAGE, ...variables });
}
function getSkillsTranslation(technology: string | undefined, language: string | undefined): string {
  return i18next.t(`skills:${String(technology)}`, { lng: language ?? DEFAULT_LANGUAGE });
}

function getCanWorkTechnologyResponse(message: AnsweredMessage): ChatResponse[] {
  const technology = getEntityValue(message.parameters, technologyEntity.name);

  switch (technology === undefined ? undefined : technologyEntity.values[technology]?.level) {
    case TECH_PROFICIENCY.FAMILIAR_INTERESTED:
      return [
        {
          content: getMessageTranslation('can_work_with_familiar_technology', message.language, {
            technology: getSkillsTranslation(technology, message.language),
          }),
          type: RESPONSE_TYPE.TEXT_RESPONSE,
        },
        {
          content: getMessageTranslation('can_work_technology_reengagement', message.language),
          type: RESPONSE_TYPE.TEXT_RESPONSE,
        },
      ];

    case TECH_PROFICIENCY.FAMILIAR_LOW_INTEREST:
      return [
        {
          content: getMessageTranslation('can_work_with_familiar_technology_but_low_interest', message.language, {
            technology: getSkillsTranslation(technology, message.language),
          }),
          type: RESPONSE_TYPE.TEXT_RESPONSE,
        },
        {
          content: getMessageTranslation('can_work_technology_reengagement', message.language),
          type: RESPONSE_TYPE.TEXT_RESPONSE,
        },
      ];

    case TECH_PROFICIENCY.FAMILIAR_UNINTERESTED:
      return [
        {
          content: getMessageTranslation('cannot_want_to_work_with_familiar_technology', message.language, {
            technology: getSkillsTranslation(technology, message.language),
          }),
          type: RESPONSE_TYPE.TEXT_RESPONSE,
        },
        {
          content: getMessageTranslation('cannot_want_to_work_with_technology_reengagement', message.language),
          type: RESPONSE_TYPE.TEXT_RESPONSE,
        },
      ];

    case TECH_PROFICIENCY.MASTER:
      return [
        {
          content: getMessageTranslation('can_work_with_master_technology', message.language, {
            technology: getSkillsTranslation(technology, message.language),
          }),
          type: RESPONSE_TYPE.TEXT_RESPONSE,
        },
        {
          content: getMessageTranslation('can_work_technology_reengagement', message.language),
          type: RESPONSE_TYPE.TEXT_RESPONSE,
        },
      ];

    case TECH_PROFICIENCY.UNFAMILIAR_COMPLEX_INTERESTED:
      return [
        {
          content: getMessageTranslation(
            'can_work_with_unfamiliar_technology_but_for_little_project',
            message.language,
            { technology: getSkillsTranslation(technology, message.language) },
          ),
          type: RESPONSE_TYPE.TEXT_RESPONSE,
        },
        {
          content: getMessageTranslation('can_work_technology_reengagement', message.language),
          type: RESPONSE_TYPE.TEXT_RESPONSE,
        },
      ];

    case TECH_PROFICIENCY.UNFAMILIAR_INTERESTED:
      return [
        {
          content: getMessageTranslation('can_work_with_unfamiliar_technology', message.language, {
            technology: getSkillsTranslation(technology, message.language),
          }),
          type: RESPONSE_TYPE.TEXT_RESPONSE,
        },
        {
          content: getMessageTranslation('can_work_technology_reengagement', message.language),
          type: RESPONSE_TYPE.TEXT_RESPONSE,
        },
      ];

    case TECH_PROFICIENCY.UNFAMILIAR_UNINTERESTED:
      return [
        {
          content: getMessageTranslation('cannot_want_to_work_with_unfamiliar_technology', message.language, {
            technology: getSkillsTranslation(technology, message.language),
          }),
          type: RESPONSE_TYPE.TEXT_RESPONSE,
        },
        {
          content: getMessageTranslation('cannot_want_to_work_with_technology_reengagement', message.language),
          type: RESPONSE_TYPE.TEXT_RESPONSE,
        },
      ];

    default:
      return [
        {
          content: getMessageTranslation('unknown_technology', message.language, {
            technology: getSkillsTranslation(technology, message.language),
          }),
          type: RESPONSE_TYPE.TEXT_RESPONSE,
        },
      ];
  }
}

export default getCanWorkTechnologyResponse;
