import { formatModelMessageToFront } from '../../../controllers/formatController/index.js';
import { logInfo } from '../../../utils/logger/index.ts';

const sendResponseMiddleware = (socket, conversation) => (next) => async (message) => {
  message.repliedAt = Date.now();
  logInfo({ conversationId: conversation._id, userId: conversation.user._id }, 'sendResponse', {
    buttons: message.buttons,
    input: message.input,
    responseId: message.responseId,
    responses: message.responses,
    responseTime: message.repliedAt - message.createdAt,
  });
  socket.sendResponses(formatModelMessageToFront(message));
  await message.save();
  await next(message);
};

export default sendResponseMiddleware;
