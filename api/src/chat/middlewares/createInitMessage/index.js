import { USER_MESSAGE_TYPE } from '../../../constants.js';
import Message from '../../../models/message/index.js';

const createInitMessageMiddleware = (socket, conversation) => (next) => async (args) => {
  if (args?.incognitoMode) {
    // if incognito mode, do not create initial message and stop middleware chain
    return;
  }

  const message = await Message.create({
    conversation: conversation._id,
    language: conversation.language,
    userMessage: {
      type: USER_MESSAGE_TYPE.INITIATE,
    },
  });
  conversation.messages.push(message._id);
  await conversation.save();
  await next(message);
};
export default createInitMessageMiddleware;
