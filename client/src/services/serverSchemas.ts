/** Reads what the server sends. `matches` ties each schema to its type of the contract. */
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

import { matches } from '@cv-assistant/contract/schema.ts';
import { DEFAULT_INPUT, INPUT_TYPE, UNREADABLE } from 'src/constants';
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

/** For `z.catch()`: reports a part that the client cannot read, and gives what takes its place. */
const reportAndUse =
  <Fallback>(part: string, fallback: Fallback) =>
  ({ issues, value }: { issues: unknown; value: unknown }): Fallback => {
    console.error(`Invalid ${part} from the server, ignored`, issues, value);
    return fallback;
  };

/** A part that the server can leave out. An invalid one is reported, then counts as left out. */
const optionalPart = <Schema extends z.ZodMiniType>(name: string, schema: Schema) =>
  z.catch(z.optional(schema), reportAndUse(name, undefined));

/** A message of the server, or what takes the place of one that the client cannot read. */
export type ReceivedMessage =
  ({ type: typeof UNREADABLE } & Pick<ServerMessage, 'date' | 'id' | 'isUser' | 'noDelay'>) | ServerMessage;

type Received<Payload> = { responses: ReceivedMessage[] } & Omit<Payload, 'responses'>;
export type ReceivedResponses = Received<ServerResponses>;
export type ReceivedStart = Received<StartResponse>;

/** Keeps the place of a message that the client cannot read, such as an old one: the visitor still reads the others. */
function toUnreadable(entry: unknown, issues: unknown): ReceivedMessage {
  console.error('Invalid message from the server', issues, entry);
  const identified = z.object({ id: z.string() }).safeParse(entry);
  return {
    date: new Date().toISOString(),
    id: identified.data?.id ?? uniqueId('unreadable-'),
    type: UNREADABLE,
  };
}

/** The only transform here: `matches` cannot check what a transform returns. */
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
  buttons: optionalPart('buttons', z.array(buttonSchema)),
  completesResponseId: optionalPart('completesResponseId', z.string()),
  // an unknown form gives the visitor the question field back
  input: z.catch(z.nullish(inputSchema), reportAndUse('input', DEFAULT_INPUT)),
  keepWaiting: optionalPart('keepWaiting', z.boolean()),
  language: optionalPart('language', z.string()),
  languageSource: optionalPart('languageSource', z.enum(['detection', 'request'])),
  responses: messagesSchema,
};

const serverResponsesSchema = matches<ReceivedResponses>()(z.object(serverResponsesShape));

const startResponseSchema = matches<ReceivedStart>()(
  z.object({
    ...serverResponsesShape,
    conversationId: z.string(),
    headline: optionalPart('headline', localizedTextSchema),
    userSecret: z.string(),
  }),
);

const streamChunkSchema = matches<StreamChunk>()(
  z.object({ content: z.string(), isDone: z.boolean(), messageId: z.string() }),
);

const blockedSchema = matches<Parameters<ServerToClientEvents['blocked']>[0]>()(z.object({ 'retry-ms': z.number() }));

/** Gives null for a payload that is not usable, and reports it. */
function parse<Schema extends z.ZodMiniType>(schema: Schema, name: string, payload: unknown): null | z.output<Schema> {
  const result = schema.safeParse(payload);
  if (result.success) return result.data;
  console.error(`Invalid ${name} from the server, ignored`, result.error.issues, payload);
  return null;
}

/** Reads a `send_responses`. Without a list of responses, nothing of it is usable. */
export const parseServerResponses = (payload: unknown): null | ReceivedResponses =>
  parse(serverResponsesSchema, 'send_responses payload', payload);

/** Reads the answer of /api/start. Without the conversation id and the secret, nothing of it is usable. */
export const parseStartResponse = (payload: unknown): null | ReceivedStart =>
  parse(startResponseSchema, '/api/start answer', payload);

export const parseStreamChunk = (payload: unknown): null | StreamChunk =>
  parse(streamChunkSchema, 'send_stream payload', payload);

/** Reads a `blocked`: how long to wait before the next connection, in ms. */
export const parseRetryDelay = (payload: unknown): null | number =>
  parse(blockedSchema, 'blocked payload', payload)?.['retry-ms'] ?? null;
