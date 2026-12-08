import type { ChatMiddleware } from '../../types.ts';

const populateConversationMiddleware: ChatMiddleware = (_socket, conversation) => (next) => async (message) => {
  await conversation.populateAll();
  await next(message);
};

export default populateConversationMiddleware;
