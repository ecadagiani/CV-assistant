import i18next from 'i18next';

import { COMPANY_ENTITY } from '#resources/constants/entity.js';
import { getCompanyPayloadCompanyExperience, PAYLOADS } from '#resources/constants/payloads.js';

import { RESPONSE_TYPE } from '../../../constants.js';
import { getEntityValue } from '../../nluController/index.js';
import { getTimelineData } from '../timeline/index.js';

function getMessageTranslation(text, language, variables = {}) {
  return i18next.t(`message:${text}`, { lng: language, ...variables });
}

function getCompanyExperienceResponse(message) {
  let company;
  if (
    message.userMessage?.content?.payload &&
    message.userMessage?.content?.payload.startsWith(PAYLOADS.COMPANY_EXPERIENCE)
  ) {
    company = getCompanyPayloadCompanyExperience(message.userMessage.content.payload);
  } else if (message.parameters) {
    company = getEntityValue(message.parameters, COMPANY_ENTITY.name);
  } else {
    return [
      {
        content: getMessageTranslation('no_company_experience', message.language),
        type: RESPONSE_TYPE.TEXT_RESPONSE,
      },
    ];
  }

  const { events } = getTimelineData(message.language);
  const companyEvents = events.filter((event) => event?.entityCompany === company && event.withEventDetail === true);
  if (companyEvents.length > 0) {
    return [
      {
        content:
          companyEvents.length > 1
            ? getMessageTranslation('present_multi_company_experience', message.language, {
                company: COMPANY_ENTITY.values[company].title,
              })
            : getMessageTranslation('present_one_company_experience', message.language, {
                company: COMPANY_ENTITY.values[company].title,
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
        company: COMPANY_ENTITY.values[company].title,
      }),
      type: RESPONSE_TYPE.TEXT_RESPONSE,
    },
  ];
}

export default getCompanyExperienceResponse;
