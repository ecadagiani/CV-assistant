import type { Socket } from 'socket.io-client';

import io from 'socket.io-client';

import type { ClientToServerEvents, ServerToClientEvents, Unvalidated } from '@cv-assistant/contract/events.ts';
import type { UserMessage } from '@cv-assistant/contract/payloads.ts';

type InitRequest = Parameters<ClientToServerEvents['send_init']>[0];

export const socket: Socket<Unvalidated<ServerToClientEvents>, ClientToServerEvents> = io(
  import.meta.env.VITE_API_URL,
  { autoConnect: false },
);

export function connect(auth: { conversationId: string; userSecret: string }): void {
  socket.auth = auth;
  socket.connect();
}

/** Asks the server to greet the visitor. */
export function emitInitializeConversation(request: InitRequest): void {
  socket.emit('send_init', request);
}

export function emitSendUserMessage(message: UserMessage): void {
  socket.emit('send_userMessage', message);
}
