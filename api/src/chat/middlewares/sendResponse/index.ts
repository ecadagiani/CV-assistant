import type { ChatMiddleware } from '../../types.ts';

import { formatModelMessageToFront } from '../../../controllers/formatController/index.ts';
import { logInfo } from '../../../utils/logger/index.ts';

const sendResponseMiddleware: ChatMiddleware = (socket, conversation) => (next) => async (message) => {
  const repliedAt = new Date();
  message.repliedAt = repliedAt;
  void logInfo({ conversationId: conversation._id, userId: conversation.user._id }, 'sendResponse', {
    buttons: message.buttons,
    input: message.input,
    responseId: message.responseId,
    responses: message.responses,
    responseTime: repliedAt.getTime() - message.createdAt.getTime(),
  });
  socket.sendResponses(formatModelMessageToFront(message));
  await message.save();
  await next(message);
};

export default sendResponseMiddleware;
