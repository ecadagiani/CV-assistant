import { COMPANY_ENTITY } from '#resources/constants/entity.ts';

import type { CompanyEntityData } from '../../resourceShapes.ts';
import type { AnsweredMessage, ChatResponse } from './types.ts';

import { RESPONSE_TYPE } from '../../constants.ts';
import { findCompanyName } from './companyRequest.ts';
import { companyExperience } from './layouts/companyExperience.ts';
import { getMessageTranslation } from './messageTranslation.ts';

const companyEntity: CompanyEntityData = COMPANY_ENTITY;

/** Answers with the cards of the company that the message names, under a sentence that introduces them. */
export function buildCompanyAnswer(message: AnsweredMessage): ChatResponse[] {
  const { language } = message;
  const name = findCompanyName(message);
  const company = Object.values(companyEntity.values).find(({ value }) => value === name);
  if (!company) return [buildText('no_company_experience_unknown', language)];

  const cards = companyExperience.build({ company: company.value }, language);
  return [buildText(getIntroduction(cards.length), language, { company: company.title }), ...cards];
}

function getIntroduction(cardCount: number): string {
  if (cardCount === 0) return 'no_company_experience';
  return cardCount === 1 ? 'present_one_company_experience' : 'present_multi_company_experience';
}

function buildText(translation: string, language: string | undefined, variables = {}): ChatResponse {
  return { content: getMessageTranslation(translation, language, variables), type: RESPONSE_TYPE.TEXT_RESPONSE };
}
