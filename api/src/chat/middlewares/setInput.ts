import { QUESTION_ID } from '#resources/constants/questionId.ts';
import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { Message, MessageDocument } from '../../models/message/index.ts';
import type { ChatMessage, ChatMiddleware } from '../types.ts';

import { INPUTS } from '../../constants.ts';
import { getDisplayedLayouts } from '../../controllers/llmController/tools/displayLayout.ts';
import { findContactFailure } from '../contactFailure.ts';
import { getPreviousMessages } from '../previousMessages.ts';

/** Shows the contact form under an answer that needs it, or else the text field. */
export const setInput: ChatMiddleware = async ({ conversation, message }, next) => {
  message.input = chooseInput(message, getPreviousMessages(conversation, message).at(-1));
  await next();
};

export function chooseInput(message: ChatMessage, previousMessage?: MessageDocument): Message['input'] {
  // the page was opened again: it finds its last input. Mongoose gives an object without type for an error, which has none
  if (message.responseId === RESPONSE_ID.R_EMPTY && previousMessage?.input?.type) return previousMessage.input;

  if (message.questionId === QUESTION_ID.Q_CONTACT_SIMPLE) return INPUTS.CONTACT_SIMPLE({});

  const failure = findContactFailure(message);
  if (failure) return INPUTS.CONTACT_SIMPLE(message.userMessage.content ?? {}, failure.refusedField);

  const [layoutInput] = getDisplayedLayouts(message).flatMap(({ layout }) => layout.input?.() ?? []);
  return layoutInput ?? INPUTS.DEFAULT();
}
