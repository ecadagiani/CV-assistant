import { z } from 'zod';

import { USER_MESSAGE_TYPE } from '../constants.ts';
import { getSettings } from '../controllers/settingController/index.ts';

/**
 * Checks what a visitor sends and keeps the known fields, trimmed and cut. The text stays as typed: whatever writes it
 * into HTML escapes it.
 */
export async function parseUserMessage(payload: unknown) {
  const { USER_CONTACT_BODY_MAX_LENGTH, USER_TEXT_INTENT_MAX_LENGTH, USER_TEXT_MAX_LENGTH } = await getSettings(
    'USER_CONTACT_BODY_MAX_LENGTH',
    'USER_TEXT_INTENT_MAX_LENGTH',
    'USER_TEXT_MAX_LENGTH',
  );
  const language = textUpTo(3);
  const questionSchema = z.object({ payload: textUpTo(128), text: textUpTo(USER_TEXT_INTENT_MAX_LENGTH) });
  const contactSchema = z.object({
    body: textUpTo(USER_CONTACT_BODY_MAX_LENGTH),
    email: textUpTo(USER_TEXT_MAX_LENGTH),
    name: textUpTo(USER_TEXT_MAX_LENGTH),
  });

  return z
    .discriminatedUnion('type', [
      z.object({ content: questionSchema, language, type: z.literal(USER_MESSAGE_TYPE.DEFAULT) }),
      z.object({ content: contactSchema, language, type: z.literal(USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND) }),
      z.object({ language, type: z.literal(USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL) }),
    ])
    .parse(payload);
}

/** A missing text is empty. */
function textUpTo(maxLength: number) {
  return z
    .string()
    .trim()
    .transform((text) => text.slice(0, maxLength))
    .default('');
}
