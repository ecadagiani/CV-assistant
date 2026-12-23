/**
 * Validation of everything the server sends: the socket payloads and the answer of /api/start.
 * The types come from the contract shared with the API; each schema is checked against its type by
 * `matches`, so the two cannot drift apart.
 */
import * as z from 'zod/mini';

import type { ServerToClientEvents } from '@cv-assistant/contract/events.ts';
import type {
  ChatButton,
  ChatInput,
  ServerMessage,
  ServerResponses,
  StartResponse,
  StreamChunk,
} from '@cv-assistant/contract/payloads.ts';

import { INPUT_TYPE } from '@cv-assistant/contract/constants.ts';
import { UNREADABLE } from 'src/constants';
import { matches } from 'src/utils/schema';
import { uniqueId } from 'src/utils/uniqueId';

import { localizedTextSchema, serverMessageSchema } from './messageSchemas';

const buttonSchema = matches<ChatButton>()(z.object({ payload: z.optional(z.string()), text: localizedTextSchema }));

const inputSchema = matches<ChatInput>()(
  z.discriminatedUnion('type', [
    z.object({
      data: z.object({ body: z.optional(z.string()), email: z.optional(z.string()), name: z.optional(z.string()) }),
      refusedField: z.optional(z.literal('email')),
      type: z.literal(INPUT_TYPE.CONTACT_SIMPLE),
    }),
    z.object({ data: z.record(z.string(), z.never()), type: z.literal(INPUT_TYPE.DEFAULT) }),
  ]),
);

/** What the chat shows for an input it cannot read: the default form. */
const DEFAULT_INPUT: ChatInput = { data: {}, type: INPUT_TYPE.DEFAULT };

/**
 * Reports what a part of a payload failed on, then lets the schema fall back.
 * @param part - The name of the part, for the console.
 * @param fallback - The value the part takes.
 * @returns The handler to give to `z.catch()`.
 */
const reportAndUse =
  <Fallback>(part: string, fallback: Fallback) =>
  ({ issues, value }: { issues: unknown; value: unknown }): Fallback => {
    console.error(`Invalid ${part} from the server, ignored`, issues, value);
    return fallback;
  };

/** A message of the server, or what takes the place of one that the client cannot read. */
export type ReceivedMessage =
  ({ type: typeof UNREADABLE } & Pick<ServerMessage, 'date' | 'id' | 'isUser' | 'noDelay'>) | ServerMessage;

type Received<Payload> = { responses: ReceivedMessage[] } & Omit<Payload, 'responses'>;
export type ReceivedResponses = Received<ServerResponses>;
export type ReceivedStart = Received<StartResponse>;

/**
 * Reports a message that the client cannot read, such as an old one stored in another shape, and keeps its place: the
 * visitor learns that something was there, and reads the rest of the conversation.
 */
function toUnreadable(entry: unknown, issues: unknown): ReceivedMessage {
  console.error('Invalid message from the server', issues, entry);
  const identified = z.object({ id: z.string() }).safeParse(entry);
  return {
    date: new Date().toISOString(),
    id: identified.data?.id ?? uniqueId('unreadable-'),
    type: UNREADABLE,
  };
}

/** The only transform of this file: `matches` cannot check what a transform returns. */
const messagesSchema = z.pipe(
  z.array(z.unknown()),
  z.transform((entries) =>
    entries.map((entry) => {
      const result = serverMessageSchema.safeParse(entry);
      return result.success ? result.data : toUnreadable(entry, result.error.issues);
    }),
  ),
);

const serverResponsesShape = {
  buttons: z.catch(z.optional(z.array(buttonSchema)), reportAndUse('buttons', undefined)),
  completesResponseId: z.catch(z.optional(z.string()), reportAndUse('completesResponseId', undefined)),
  input: z.catch(z.nullish(inputSchema), reportAndUse('input', DEFAULT_INPUT)),
  keepWaiting: z.catch(z.optional(z.boolean()), reportAndUse('keepWaiting', undefined)),
  language: z.catch(z.optional(z.string()), reportAndUse('language', undefined)),
  languageSource: z.catch(z.optional(z.enum(['detection', 'request'])), reportAndUse('languageSource', undefined)),
  responses: messagesSchema,
};

const serverResponsesSchema = matches<ReceivedResponses>()(z.object(serverResponsesShape));

const startResponseSchema = matches<ReceivedStart>()(
  z.object({
    ...serverResponsesShape,
    conversationId: z.string(),
    headline: z.catch(z.optional(localizedTextSchema), reportAndUse('headline', undefined)),
    userId: z.string(),
  }),
);

const streamChunkSchema = matches<StreamChunk>()(
  z.object({ content: z.string(), isDone: z.boolean(), messageId: z.string() }),
);

const blockedSchema = matches<Parameters<ServerToClientEvents['blocked']>[0]>()(z.object({ 'retry-ms': z.number() }));

/**
 * Validates a payload with its schema.
 * @param schema - The schema of the payload.
 * @param name - The name of the payload, for the console.
 * @param payload - What the server sent.
 * @returns The typed payload, or null when it is not usable at all.
 */
function parse<Schema extends z.ZodMiniType>(schema: Schema, name: string, payload: unknown): null | z.output<Schema> {
  const result = schema.safeParse(payload);
  if (!result.success) {
    console.error(`Invalid ${name} from the server, ignored`, result.error.issues, payload);
    return null;
  }
  return result.data;
}

/**
 * Validates the payload of `send_responses`. Its invalid parts are reported one by one.
 * @param payload - What the socket received.
 * @returns The typed payload, or null when it is not an object with an array of responses.
 */
export const parseServerResponses = (payload: unknown): null | ReceivedResponses =>
  parse(serverResponsesSchema, 'send_responses payload', payload);

/**
 * Validates the answer of /api/start. Its invalid parts are reported one by one.
 * @param payload - The body of the answer.
 * @returns The typed answer, or null when it lacks the ids of the user and of the conversation.
 */
export const parseStartResponse = (payload: unknown): null | ReceivedStart =>
  parse(startResponseSchema, '/api/start answer', payload);

/**
 * Validates the payload of `send_stream`.
 * @param payload - What the socket received.
 * @returns The typed chunk, or null when it is invalid.
 */
export const parseStreamChunk = (payload: unknown): null | StreamChunk =>
  parse(streamChunkSchema, 'send_stream payload', payload);

/**
 * Validates the payload of `blocked`, which refuses a connection for a while.
 * @param payload - What the socket received.
 * @returns How long to wait before the next connection, in ms, or null when the payload is invalid.
 */
export const parseRetryDelay = (payload: unknown): null | number =>
  parse(blockedSchema, 'blocked payload', payload)?.['retry-ms'] ?? null;
