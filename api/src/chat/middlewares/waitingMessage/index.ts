import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { ChatMiddleware } from '../../types.ts';

import { formatWaitingMessageToFront } from '../../../controllers/formatController/index.ts';
import { getResponse } from '../../../controllers/responsesController/responses/index.ts';
import { getSetting } from '../../../controllers/settingController/index.ts';

// send a message to the user if the bot is taking too long to respond
const waitingMessageMiddleware: ChatMiddleware = (socket) => (next) => async (message) => {
  const WAITING_MESSAGE_TIMEOUT = await getSetting('WAITING_MESSAGE_TIMEOUT');
  // wait for LLM message, if it takes too long, send a message to the user
  const waitTimeoutId = setTimeout(() => {
    socket.sendResponses(formatWaitingMessageToFront(getResponse(RESPONSE_ID.R_WAITING)(message)));
    // message.responses.push(...getResponse(RESPONSE_ID.R_WAITING)(language));
    // await message.save();
  }, WAITING_MESSAGE_TIMEOUT);

  await next(message);

  clearTimeout(waitTimeoutId);
};

export default waitingMessageMiddleware;
