import io from 'socket.io-client';

import { emitEventChatSendMessage } from './event';

export const socket = io(import.meta.env.VITE_API_URL, { autoConnect: false });

export function connect(userId, conversationId) {
  socket.auth = { conversationId, userId };
  socket.connect();
}

export const emitInitializeConversation = (userId, conversationId, language, incognitoMode = false) => {
  if (socket) {
    socket.emit('send_init', {
      conversationId,
      incognitoMode,
      language,
      userId,
    });
  }
};

export const emitSendUserMessage = ({ content, language, type }) => {
  if (socket) {
    emitEventChatSendMessage({ content, language, type });
    socket.emit('send_userMessage', { content, language, type });
  }
};
