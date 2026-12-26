/** A question about one company. A button names the company in its payload, and Dialogflow finds the name in a text. */
import { COMPANY_ENTITY } from '#resources/constants/entity.ts';
import { INTENTS } from '#resources/constants/intents.ts';
import { getCompanyPayloadCompanyExperience, PAYLOADS } from '#resources/constants/payloads.ts';

import type { Message } from '../../models/message/index.ts';

import { getEntityValue } from '../nluController.ts';

export function isAboutCompany({ intent, userMessage }: Pick<Message, 'intent' | 'userMessage'>): boolean {
  const isCompanyButton = userMessage?.content?.payload?.startsWith(PAYLOADS.COMPANY_EXPERIENCE) ?? false;
  return isCompanyButton || intent?.displayName === INTENTS.Q_COMPANY_EXPERIENCE;
}

/** A value of the company entity, such as `globex`, unless the visitor names a company that it lacks. */
export function findCompanyName({
  parameters,
  userMessage,
}: Pick<Message, 'parameters' | 'userMessage'>): string | undefined {
  const payload = userMessage?.content?.payload;
  return payload ? getCompanyPayloadCompanyExperience(payload) : getEntityValue(parameters, COMPANY_ENTITY.name);
}
