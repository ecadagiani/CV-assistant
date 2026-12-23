import { INTENTS } from '#resources/constants/intents.ts';
import { PAYLOADS } from '#resources/constants/payloads.ts';

import type { PopulatedConversation } from '../../../models/conversation/index.ts';
import type { ChatMessage, ChatMiddleware } from '../../types.ts';

import { ERROR_CODES, INPUTS, USER_MESSAGE_TYPE } from '../../../constants.ts';
import { getDisplayedLayouts } from '../../../controllers/llmController/tools/displayLayout/index.ts';

async function getInput(conversation: PopulatedConversation, message: ChatMessage): Promise<ChatMessage['input']> {
  const {
    error = null,
    intent = null,
    isInitiate,
    isLongTimeNoSee,
    isNewConversation,
    isNewUser,
    userMessage,
  } = message;

  if (isInitiate) {
    if (isNewUser || isNewConversation || isLongTimeNoSee) {
      return INPUTS.DEFAULT();
    }
    // if initiate and not new user or conversation, re-send the previous message input
    const previousMessage = await conversation.findLastMessageNotEmpty(message._id);
    // Mongoose gives an object without type for an error answer, which has no input
    if (previousMessage?.input?.type) {
      return previousMessage.input;
    }
  }

  if (error?.name && userMessage.type === USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND) {
    const isAddressRefused =
      error.name === ERROR_CODES.INVALID_EMAIL_ADDRESS_ERROR || error.name === ERROR_CODES.INVALID_EMAIL_FORMAT_ERROR;
    // an empty address tells the client that this field is the wrong one
    return INPUTS.CONTACT_SIMPLE({ ...userMessage.content, ...(isAddressRefused && { email: '' }) });
  }

  if (userMessage.content?.payload === PAYLOADS.CONTACT_SIMPLE) {
    return INPUTS.CONTACT_SIMPLE({});
  }

  if (intent?.displayName === INTENTS.Q_CONTACT_SIMPLE) {
    return INPUTS.CONTACT_SIMPLE({});
  }
  const [layoutInput] = getDisplayedLayouts(message).flatMap(({ layout }) => layout.input?.() ?? []);
  return layoutInput ?? INPUTS.DEFAULT();
}

const findInputMiddleware: ChatMiddleware = (_socket, conversation) => (next) => async (message) => {
  message.input = await getInput(conversation, message);
  await next(message);
};

export default findInputMiddleware;
