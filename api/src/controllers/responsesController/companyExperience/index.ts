import i18next from 'i18next';

import { COMPANY_ENTITY } from '#resources/constants/entity.ts';
import { getCompanyPayloadCompanyExperience, PAYLOADS } from '#resources/constants/payloads.ts';

import type { CompanyEntityData } from '../../../resourceShapes.ts';
import type { AnsweredMessage, ChatResponse } from '../types.ts';

import { DEFAULT_LANGUAGE } from '../../../config/index.ts';
import { RESPONSE_TYPE } from '../../../constants.ts';
import { getEntityValue } from '../../nluController/index.ts';
import { getTimelineData } from '../timeline/index.ts';

const companyEntity: CompanyEntityData = COMPANY_ENTITY;

function getMessageTranslation(text: string, language: string | undefined, variables = {}): string {
  return i18next.t(`message:${text}`, { lng: language ?? DEFAULT_LANGUAGE, ...variables });
}

/** The answer when no known company can be read from the message. */
function noCompanyResponse(language: string | undefined): ChatResponse[] {
  return [
    {
      content: getMessageTranslation('no_company_experience_unknown', language),
      type: RESPONSE_TYPE.TEXT_RESPONSE,
    },
  ];
}

function getCompanyExperienceResponse(message: AnsweredMessage): ChatResponse[] {
  let company: string | undefined;
  const payload = message.userMessage?.content?.payload;
  if (payload?.startsWith(PAYLOADS.COMPANY_EXPERIENCE)) {
    company = getCompanyPayloadCompanyExperience(payload);
  } else if (message.parameters) {
    company = getEntityValue(message.parameters, companyEntity.name);
  }

  // a message without company, or with a company the entity does not know (an own key only: the payload
  // comes from the visitor, and "constructor" is not a company)
  const companyValue =
    company !== undefined && Object.hasOwn(companyEntity.values, company) ? companyEntity.values[company] : undefined;
  if (!companyValue) return noCompanyResponse(message.language);
  const companyTitle = companyValue.title;

  const { events } = getTimelineData(message.language);
  const companyEvents = events.filter((event) => event.entityCompany === company && event.withEventDetail === true);
  if (companyEvents.length > 0) {
    return [
      {
        content:
          companyEvents.length > 1
            ? getMessageTranslation('present_multi_company_experience', message.language, {
                company: companyTitle,
              })
            : getMessageTranslation('present_one_company_experience', message.language, {
                company: companyTitle,
                nbEvents: companyEvents.length,
              }),
        type: RESPONSE_TYPE.TEXT_RESPONSE,
      },
      ...companyEvents.map((event) => ({
        content: event,
        noScroll: true,
        type: RESPONSE_TYPE.EVENT,
      })),
    ];
  }
  return [
    {
      content: getMessageTranslation('no_company_experience', message.language, {
        company: companyTitle,
      }),
      type: RESPONSE_TYPE.TEXT_RESPONSE,
    },
  ];
}

export default getCompanyExperienceResponse;
