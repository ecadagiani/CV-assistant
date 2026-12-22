import i18next from 'i18next';

import { TECHNOLOGY_ENTITY } from '#resources/constants/entity.ts';

import type { TechnologyEntityData } from '../../../resourceShapes.ts';
import type { AnsweredMessage, ChatResponse } from '../types.ts';

import { DEFAULT_LANGUAGE } from '../../../config/index.ts';
import { RESPONSE_TYPE } from '../../../constants.ts';
import { getEntityValue } from '../../nluController/index.ts';
import { hasCompanyCard } from '../layouts/companyExperience/index.ts';
import { getTimelineData } from '../layouts/timeline/index.ts';

const technologyEntity: TechnologyEntityData = TECHNOLOGY_ENTITY;

function getMessageTranslation(text: string, language: string | undefined, variables = {}): string {
  return i18next.t(`message:${text}`, { lng: language ?? DEFAULT_LANGUAGE, ...variables });
}
function getSkillsTranslation(technology: string | undefined, language: string | undefined): string {
  return i18next.t(`skills:${String(technology)}`, { lng: language ?? DEFAULT_LANGUAGE });
}

function getDidWorkTechnologyResponse(message: AnsweredMessage): ChatResponse[] {
  const technology = getEntityValue(message.parameters, technologyEntity.name);
  const { events } = getTimelineData(message.language);
  const eventForTechnology = events.filter(
    (event) => technology !== undefined && (event.entityTechnologies ?? []).includes(technology),
  );
  if (eventForTechnology.length > 0) {
    return [
      {
        content: `${getMessageTranslation('events_with_technology', message.language, {
          count: eventForTechnology.length,
          technology: getSkillsTranslation(technology, message.language),
        })}\n\n${eventForTechnology
          .map((event) =>
            hasCompanyCard(event)
              ? getMessageTranslation('events_with_technology_item_link', message.language, {
                  company: event.title,
                  entityCompany: event.entityCompany,
                })
              : getMessageTranslation('events_with_technology_item_no_link', message.language, {
                  company: event.title,
                  entityCompany: event.entityCompany,
                }),
          )
          .join('\n\n')}`,
        type: RESPONSE_TYPE.TEXT_RESPONSE,
      },
      {
        content: getMessageTranslation('events_with_technology_end', message.language, {
          technology: getSkillsTranslation(technology, message.language),
        }),
        type: RESPONSE_TYPE.TEXT_RESPONSE,
      },
    ];
  }

  return [
    {
      content: getMessageTranslation('no_event_for_technology', message.language, {
        technology: getSkillsTranslation(technology, message.language),
      }),
      type: RESPONSE_TYPE.TEXT_RESPONSE,
    },
  ];
}

export default getDidWorkTechnologyResponse;
