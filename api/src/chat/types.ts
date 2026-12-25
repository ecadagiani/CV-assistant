import type { SentResponses } from '../controllers/responsesController/sentResponses.ts';
import type { PopulatedConversation } from '../models/conversation.ts';
import type { Message, MessageDocument } from '../models/message/index.ts';

/** What the chat uses of the socket of a visitor. */
export type ChatSocket = {
  /** The IP of the visitor, behind the proxy in production. */
  address: string;
  sendResponses: (serverResponses: SentResponses) => void;
  /** Sends the text of an LLM response so far; `isDone` with the last piece. */
  sendStream: (sentResponseId: string, content: string, isDone: boolean) => void;
};

/** A visitor connected to the chat, in the conversation that their page shows. */
export type Visitor = { conversation: PopulatedConversation; socket: ChatSocket };

/** One exchange of the chat: what the visitor sent, then the answer that the middlewares fill in. */
export type ChatMessage = { userMessage: NonNullable<Message['userMessage']> } & MessageDocument;

export type ChatContext = { message: ChatMessage } & Visitor;

/** One step of an answer. It works on the context, then calls `next` to run the steps after it. */
export type ChatMiddleware = (context: ChatContext, next: () => Promise<void>) => Promise<void>;
