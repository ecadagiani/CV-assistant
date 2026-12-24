import type { ChatMiddleware } from '../types.ts';

import { getSetting } from '../../controllers/settingController/index.ts';

/** Tells a first visit from a return: the greeting depends on it. */
export const setGreetingFlags: ChatMiddleware = async ({ conversation, message }, next) => {
  const { messages, user } = conversation;
  const longTimeAgo = Date.now() - (await getSetting('NO_SEE_DURATION'));
  const previousMessage = messages.at(-2); // the last one is the greeting itself
  message.isInitiate = true;
  message.isNewConversation = messages.length === 1;
  message.isNewUser = message.isNewConversation && user.conversations.length === 1;
  message.isLongTimeNoSee = previousMessage !== undefined && previousMessage.createdAt.getTime() < longTimeAgo;
  await next();
};
