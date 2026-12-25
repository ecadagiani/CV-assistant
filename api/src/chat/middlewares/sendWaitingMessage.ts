import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { ChatMiddleware } from '../types.ts';

import { buildPreparedAnswer } from '../../controllers/responsesController/preparedAnswer.ts';
import { formatWaitingMessageToFront } from '../../controllers/responsesController/sentResponses.ts';
import { getSetting } from '../../controllers/settingController/index.ts';

/** Asks for patience when the answer is long to come. */
export const sendWaitingMessage: ChatMiddleware = async ({ message, socket }, next) => {
  const delay = await getSetting('WAITING_MESSAGE_TIMEOUT');
  const timer = setTimeout(() => {
    socket.sendResponses(formatWaitingMessageToFront(buildPreparedAnswer(RESPONSE_ID.R_WAITING, message)));
  }, delay);
  try {
    await next();
  } finally {
    clearTimeout(timer);
  }
};
