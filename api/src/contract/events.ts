/** The events of the chat socket. */
/* eslint-disable @typescript-eslint/naming-convention -- the event names as they are on the wire */
import type { ServerResponses, StreamChunk, UserMessage } from './payloads.ts';

/** DateValue: see ServerMessage. */
export interface ServerToClientEvents<DateValue = string> {
  blocked: (payload: { 'retry-ms': number }) => void;
  ready: (payload: { conversationId: string; userId: string }) => void;
  send_responses: (payload: ServerResponses<DateValue>) => void;
  send_stream: (payload: StreamChunk) => void;
}

export interface ClientToServerEvents {
  send_init: (payload: { conversationId: string; incognitoMode: boolean; language: string; userId: string }) => void;
  send_userMessage: (payload: UserMessage) => void;
}

/** The same events as the side that receives them sees them: nothing is trusted before it is validated. */
export type Unvalidated<Events> = { [Event in keyof Events]: (payload: unknown) => void };
