/**
 * Validation of everything the server sends: the socket payloads and the answer of /api/start.
 * The types come from the contract shared with the API; each schema is checked against its type by
 * `matches`, so the two cannot drift apart.
 */
import { z } from 'zod';

import type {
  ChatButton,
  ChatInput,
  EventSkill,
  FileContent,
  HistoryUserMessage,
  ImageContent,
  LocalizedText,
  ServerMessage,
  ServerResponses,
  SkillCategory,
  SkillItem,
  StartResponse,
  StreamChunk,
  TimelineContent,
  TimelineEvent,
} from '@cv-assistant/contract/payloads.ts';

import { INPUT_TYPE, RESPONSE_TYPE, USER_MESSAGE_TYPE } from '@cv-assistant/contract/constants.ts';
import { matches } from 'src/utils/schema';

const localizedTextSchema = matches<LocalizedText>()(
  z.union([z.string(), z.object({ en: z.string(), fr: z.string() })]),
);

const buttonSchema = matches<ChatButton>()(z.object({ payload: z.string().optional(), text: localizedTextSchema }));

const fileSchema = matches<FileContent>()(z.object({ fileType: z.string(), name: z.string(), url: z.string() }));

const imageSchema = matches<ImageContent>()(
  z.object({
    alt: z.string(),
    height: z.number().optional(),
    id: z.string().optional(),
    src: z.string(),
    width: z.number().optional(),
  }),
);

const eventSkillSchema = matches<EventSkill>()(
  z.object({
    color: z.string().optional(),
    icon: z.string(),
    iconOutlined: z.string().optional(),
    id: z.string(),
    name: z.string(),
    text: z.string().optional(),
    usageRatio: z.number().optional(),
  }),
);

const timelineEventSchema = matches<TimelineEvent>()(
  z.object({
    captures: z.array(z.string()).optional(),
    capturesOptions: z.object({ width: z.string().optional() }).optional(),
    color: z.string().optional(),
    end: z.string().optional(),
    icon: z.string().optional(),
    iconAlt: z.string().optional(),
    id: z.string(),
    kind: z.enum(['study', 'work']).optional(),
    ongoing: z.boolean().optional(),
    projectLink: z.string().optional(),
    skills: z.array(eventSkillSchema).optional(),
    start: z.string(),
    summarizedText: z.string().optional(),
    text: z.string(),
    timelinePosition: z.number(),
    title: z.string(),
    titleLine: z.string().optional(),
    withEventDetail: z.boolean().optional(),
    withSkillsDetails: z.boolean().optional(),
  }),
);

const timelineSchema = matches<TimelineContent>()(
  z.object({
    events: z.array(timelineEventSchema),
    params: z
      .object({
        skipKeepEndMonth: z.boolean().optional(),
        skipKeepStartMonth: z.boolean().optional(),
        skipMinLength: z.number().optional(),
      })
      .optional(),
  }),
);

const skillItemSchema = matches<SkillItem>()(
  z.object({
    highlight: z.boolean().optional(),
    image: z.string(),
    name: z.string(),
    score: z.number(),
    shrinkText: z.boolean().optional(),
    tooltipText: z.string().optional(),
    transformImageSize: z.number().optional(),
  }),
);

const skillCategorySchema = matches<SkillCategory>()(
  z.object({
    key: z.string(),
    links: z.array(z.object({ from: z.string(), to: z.string() })),
    skills: z.record(z.string(), z.object({ item: skillItemSchema, variant: skillItemSchema.optional() })),
  }),
);

const historyUserMessageSchema = matches<HistoryUserMessage>()(
  z.object({
    content: z
      .object({
        body: z.string().optional(),
        email: z.string().optional(),
        name: z.string().optional(),
        payload: z.string().optional(),
        text: z.string().optional(),
      })
      .optional(),
    language: z.string().optional(),
    type: z.enum(USER_MESSAGE_TYPE).optional(),
  }),
);

const messageBase = {
  date: z.string(),
  id: z.string(),
  isUser: z.boolean().optional(),
  noDelay: z.boolean().optional(),
  noScroll: z.boolean().optional(),
};

const serverMessageSchema = matches<ServerMessage>()(
  z.discriminatedUnion('type', [
    z.object({ ...messageBase, content: fileSchema, type: z.literal(RESPONSE_TYPE.FILE) }),
    z.object({ ...messageBase, content: historyUserMessageSchema, type: z.literal(RESPONSE_TYPE.USER_MESSAGE) }),
    z.object({ ...messageBase, content: imageSchema, type: z.literal(RESPONSE_TYPE.IMAGE) }),
    z.object({ ...messageBase, content: localizedTextSchema, type: z.literal(RESPONSE_TYPE.TEXT_RESPONSE) }),
    z.object({ ...messageBase, content: z.array(skillCategorySchema), type: z.literal(RESPONSE_TYPE.SKILLS) }),
    z.object({ ...messageBase, content: timelineSchema, type: z.literal(RESPONSE_TYPE.TIMELINE) }),
    z.object({ ...messageBase, content: timelineEventSchema, type: z.literal(RESPONSE_TYPE.EVENT) }),
    z.object({
      ...messageBase,
      content: z.object({ isVerified: z.boolean(), text: z.string() }),
      type: z.literal(RESPONSE_TYPE.LLM_RESPONSE),
    }),
    z.object({
      ...messageBase,
      content: z.object({ picture: z.string(), pictureAlt: z.string(), text: localizedTextSchema }),
      type: z.literal(RESPONSE_TYPE.TEXT_WITH_IMAGE),
    }),
    z.object({ ...messageBase, type: z.literal(RESPONSE_TYPE.RESTART) }),
  ]),
);

const inputSchema = matches<ChatInput>()(
  z.discriminatedUnion('type', [
    z.object({
      data: z.object({ body: z.string().optional(), email: z.string().optional(), name: z.string().optional() }),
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
 * @returns The handler to give to `.catch()`.
 */
const reportAndUse =
  <Fallback>(part: string, fallback: Fallback) =>
  ({ issues, value }: { issues: unknown; value: unknown }): Fallback => {
    console.error(`Invalid ${part} from the server, ignored`, issues, value);
    return fallback;
  };

/**
 * Keeps the valid entries and reports the others: one message the client cannot read, such as an old
 * one stored in another shape, must not hide the rest of the conversation.
 * The only transform of this file: `matches` cannot check what a transform returns.
 */
const validMessagesSchema = z.array(z.unknown()).transform((entries) =>
  entries.flatMap((entry) => {
    const result = serverMessageSchema.safeParse(entry);
    if (!result.success) console.error('Invalid message from the server, skipped', result.error.issues, entry);
    return result.success ? [result.data] : [];
  }),
);

const serverResponsesShape = {
  buttons: z.array(buttonSchema).optional().catch(reportAndUse('buttons', undefined)),
  completesResponseId: z.string().optional().catch(reportAndUse('completesResponseId', undefined)),
  input: inputSchema.nullish().catch(reportAndUse('input', DEFAULT_INPUT)),
  keepWaiting: z.boolean().optional().catch(reportAndUse('keepWaiting', undefined)),
  language: z.string().optional().catch(reportAndUse('language', undefined)),
  responses: validMessagesSchema,
};

const serverResponsesSchema = matches<ServerResponses>()(z.object(serverResponsesShape));

const startResponseSchema = matches<StartResponse>()(
  z.object({
    ...serverResponsesShape,
    conversationId: z.string(),
    headline: localizedTextSchema.optional().catch(reportAndUse('headline', undefined)),
    userId: z.string(),
  }),
);

const streamChunkSchema = matches<StreamChunk>()(
  z.object({ content: z.string(), isDone: z.boolean(), messageId: z.string() }),
);

/**
 * Validates a payload with its schema.
 * @param schema - The schema of the payload.
 * @param name - The name of the payload, for the console.
 * @param payload - What the server sent.
 * @returns The typed payload, or null when it is not usable at all.
 */
function parse<Schema extends z.ZodType>(schema: Schema, name: string, payload: unknown): null | z.output<Schema> {
  const result = schema.safeParse(payload);
  if (!result.success) {
    console.error(`Invalid ${name} from the server, ignored`, result.error.issues, payload);
    return null;
  }
  return result.data;
}

/**
 * Validates the payload of `send_responses`. Its invalid parts are reported and dropped one by one.
 * @param payload - What the socket received.
 * @returns The typed payload, or null when it is not an object with an array of responses.
 */
export const parseServerResponses = (payload: unknown): null | ServerResponses =>
  parse(serverResponsesSchema, 'send_responses payload', payload);

/**
 * Validates the answer of /api/start. Its invalid parts are reported and dropped one by one.
 * @param payload - The body of the answer.
 * @returns The typed answer, or null when it lacks the ids of the user and of the conversation.
 */
export const parseStartResponse = (payload: unknown): null | StartResponse =>
  parse(startResponseSchema, '/api/start answer', payload);

/**
 * Validates the payload of `send_stream`.
 * @param payload - What the socket received.
 * @returns The typed chunk, or null when it is invalid.
 */
export const parseStreamChunk = (payload: unknown): null | StreamChunk =>
  parse(streamChunkSchema, 'send_stream payload', payload);
