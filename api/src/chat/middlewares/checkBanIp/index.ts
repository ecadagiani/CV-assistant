import type { ChatMiddleware } from '../../types.ts';

import { isCountryBanned, isIpBanned } from '../../../controllers/ipController/index.ts';
import { logInfo } from '../../../utils/logger/index.ts';

const checkBanIpSocketMiddleware: ChatMiddleware<unknown> = (socket, conversation) => (next) => async (message) => {
  const { ip } = conversation;
  if (!ip) throw new TypeError('The conversation has no IP');
  const result = await Promise.all([
    isIpBanned(ip.address),
    isIpBanned(socket.handshake.address),
    isCountryBanned(ip.country),
  ]);
  if (result.some((isBanned) => isBanned)) {
    void logInfo(
      { conversationId: conversation._id, userId: conversation.user._id },
      `Banned IP detected - ${String(ip.address)}`,
    );
    return;
  }
  await next(message);
};

export default checkBanIpSocketMiddleware;
