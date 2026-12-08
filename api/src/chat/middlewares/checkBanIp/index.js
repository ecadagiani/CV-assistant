import { isCountryBanned, isIpBanned } from '../../../controllers/ipController/index.ts';
import { logInfo } from '../../../utils/logger/index.ts';

const checkBanIpSocketMiddleware =
  (socket, conversation) =>
  (next) =>
  async (...args) => {
    const result = await Promise.all([
      isIpBanned(conversation.ip.address),
      isIpBanned(socket.handshake.address),
      isCountryBanned(conversation.ip.country),
    ]);
    if (result.some((isBanned) => isBanned)) {
      logInfo(
        { conversationId: conversation._id, userId: conversation.user._id },
        `Banned IP detected - ${conversation.ip.address}`,
      );
      return;
    }
    await next(...args);
  };

export default checkBanIpSocketMiddleware;
