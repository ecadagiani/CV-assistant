import type { SentResponses } from '../controllers/formatController/index.ts';
import type { PopulatedConversation } from '../models/conversation/index.ts';
import type { Message, MessageDocument } from '../models/message/index.ts';

/** What the middlewares use of the socket of a visitor. */
export interface ChatSocket {
  handshake: { address: string };
  sendResponses: (serverResponses: SentResponses) => void;
  /** Sends the text of an LLM response so far; `isDone` with the last piece. */
  sendStream: (messageId: string, content: string, isDone: boolean) => void;
}

/** A message in a chain: the chain creates it with its user message. */
export type ChatMessage = { userMessage: NonNullable<Message['userMessage']> } & MessageDocument;

/** Calls the rest of the chain. A middleware that does not call it stops the chain. */
type Next<Output> = (message: Output) => Promise<void> | void;

/**
 * One step of a chain (see ChatMiddlewareSystem): it receives what the previous step passed to `next`.
 * The first steps of the reply chain receive the payload of the visitor, the others the message.
 */
export type ChatMiddleware<Input = ChatMessage, Output = Input> = (
  socket: ChatSocket,
  conversation: PopulatedConversation,
) => (next: Next<Output>) => (message: Input) => Promise<void>;

/** A step of the error chain: it receives the error and the arguments of the middleware that threw. */
export type ChatErrorMiddleware = (
  socket: ChatSocket,
  conversation: PopulatedConversation,
) => (next: (error: unknown, args?: unknown[]) => void) => (error: unknown, args?: unknown[]) => Promise<void> | void;
