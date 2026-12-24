import type { Language } from '@cv-assistant/contract/constants.ts';

import type { ChatMessage, Visitor } from './types.ts';

import { USER_MESSAGE_TYPE } from '../constants.ts';
import { answerWithError } from './answerWithError.ts';
import { GREETING_CHAIN } from './chains.ts';
import { createMessage } from './createMessage.ts';
import { runChain } from './runChain.ts';

/** Greets a visitor who opens the page, in its language. It never rejects: a failure is answered too. */
export async function greetVisitor(
  { conversation, socket }: Visitor,
  pageLanguage: Language | undefined,
): Promise<void> {
  let message: ChatMessage | undefined;
  try {
    message = await createMessage(conversation, { language: pageLanguage, type: USER_MESSAGE_TYPE.INITIATE });
    await runChain(GREETING_CHAIN, { conversation, message, socket });
  } catch (error) {
    await answerWithError(error, { conversation, message, socket });
  }
}
