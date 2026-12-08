import type { Socket } from 'socket.io-client';

import io from 'socket.io-client';

import type { ClientToServerEvents, ServerToClientEvents, Unvalidated } from 'contract/events';
import type { UserMessage } from 'contract/payloads';

import { emitEventChatSendMessage } from './event';

export const socket: Socket<Unvalidated<ServerToClientEvents>, ClientToServerEvents> = io(
  import.meta.env.VITE_API_URL,
  { autoConnect: false },
);

export function connect(userId: string, conversationId: string): void {
  socket.auth = { conversationId, userId };
  socket.connect();
}

export const emitInitializeConversation = (
  userId: string,
  conversationId: string,
  language: string,
  incognitoMode = false,
): void => {
  socket.emit('send_init', {
    conversationId,
    incognitoMode,
    language,
    userId,
  });
};

export const emitSendUserMessage = (message: UserMessage): void => {
  emitEventChatSendMessage(message);
  socket.emit('send_userMessage', message);
};
