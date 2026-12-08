import i18next from 'i18next';

import { COMPANY_ENTITY } from '#resources/constants/entity.js';
import { getCompanyPayloadCompanyExperience, PAYLOADS } from '#resources/constants/payloads.js';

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

/** @throws {TypeError} When the company is not one of the company entity. */
function getCompanyExperienceResponse(message: AnsweredMessage): ChatResponse[] {
  let company: string | undefined;
  const payload = message.userMessage?.content?.payload;
  if (payload?.startsWith(PAYLOADS.COMPANY_EXPERIENCE)) {
    // The resources are JavaScript without types
    company = getCompanyPayloadCompanyExperience(payload) as string;
  } else if (message.parameters) {
    company = getEntityValue(message.parameters, companyEntity.name);
  } else {
    return [
      {
        content: getMessageTranslation('no_company_experience', message.language),
        type: RESPONSE_TYPE.TEXT_RESPONSE,
      },
    ];
  }

  const companyValue = company === undefined ? undefined : companyEntity.values[company];
  if (!companyValue) throw new TypeError(`Unknown company: ${String(company)}`);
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
