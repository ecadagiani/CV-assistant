/** The schema of a message of the server. `matches` ties each part to its type of the contract. */
import * as z from 'zod/mini';

import type { ResponseType } from '@cv-assistant/contract/constants.ts';
import type {
  EventSkill,
  FileContent,
  HistoryUserMessage,
  ImageContent,
  LocalizedText,
  ServerMessage,
  SkillCategory,
  SkillItem,
  TimelineContent,
  TimelineEvent,
} from '@cv-assistant/contract/payloads.ts';

import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from '@cv-assistant/contract/constants.ts';
import { matches } from '@cv-assistant/contract/schema.ts';

export const localizedTextSchema = matches<LocalizedText>()(
  z.union([z.string(), z.object({ en: z.string(), fr: z.string() })]),
);

const fileSchema = matches<FileContent>()(z.object({ fileType: z.string(), name: z.string(), url: z.string() }));

const imageSchema = matches<ImageContent>()(
  z.object({
    alt: z.string(),
    height: z.optional(z.number()),
    id: z.optional(z.string()),
    src: z.string(),
    width: z.optional(z.number()),
  }),
);

const eventSkillSchema = matches<EventSkill>()(
  z.object({
    id: z.string(),
    name: z.string(),
    text: z.optional(z.string()),
    usageRatio: z.optional(z.number()),
  }),
);

const timelineEventSchema = matches<TimelineEvent>()(
  z.object({
    captures: z.optional(z.array(z.string())),
    end: z.optional(z.string()),
    id: z.string(),
    kind: z.optional(z.enum(['study', 'work'])),
    ongoing: z.optional(z.boolean()),
    projectLink: z.optional(z.string()),
    skills: z.optional(z.array(eventSkillSchema)),
    start: z.string(),
    summarizedText: z.optional(z.string()),
    text: z.string(),
    title: z.string(),
    withEventDetail: z.optional(z.boolean()),
    withSkillsDetails: z.optional(z.boolean()),
  }),
);

const timelineSchema = matches<TimelineContent>()(
  z.object({
    events: z.array(timelineEventSchema),
    params: z.optional(z.object({ skipMinLength: z.optional(z.number()) })),
  }),
);

const skillItemSchema = matches<SkillItem>()(
  z.object({
    highlight: z.optional(z.boolean()),
    name: z.string(),
    score: z.number(),
    tooltipText: z.optional(z.string()),
  }),
);

const skillCategorySchema = matches<SkillCategory>()(
  z.object({
    key: z.string(),
    links: z.array(z.object({ from: z.string(), to: z.string() })),
    skills: z.record(z.string(), z.object({ item: skillItemSchema, variant: z.optional(skillItemSchema) })),
  }),
);

const historyUserMessageSchema = matches<HistoryUserMessage>()(
  z.object({
    content: z.optional(
      z.object({
        body: z.optional(z.string()),
        email: z.optional(z.string()),
        name: z.optional(z.string()),
        payload: z.optional(z.string()),
        text: z.optional(z.string()),
      }),
    ),
    language: z.optional(z.string()),
    type: z.optional(z.enum(USER_MESSAGE_TYPE)),
  }),
);

const messageBase = {
  date: z.string(),
  id: z.string(),
  isUser: z.optional(z.boolean()),
  noDelay: z.optional(z.boolean()),
};

const messageSchema = <Type extends ResponseType, Content extends z.ZodMiniType>(type: Type, content: Content) =>
  z.object({ ...messageBase, content, type: z.literal(type) });

export const serverMessageSchema = matches<ServerMessage>()(
  z.discriminatedUnion('type', [
    messageSchema(RESPONSE_TYPE.EVENT, timelineEventSchema),
    messageSchema(RESPONSE_TYPE.FILE, fileSchema),
    messageSchema(RESPONSE_TYPE.IMAGE, imageSchema),
    messageSchema(RESPONSE_TYPE.LLM_RESPONSE, z.object({ isVerified: z.boolean(), text: z.string() })),
    messageSchema(RESPONSE_TYPE.SKILLS, z.array(skillCategorySchema)),
    messageSchema(RESPONSE_TYPE.TEXT_RESPONSE, localizedTextSchema),
    messageSchema(
      RESPONSE_TYPE.TEXT_WITH_IMAGE,
      z.object({ picture: z.string(), pictureAlt: z.string(), text: localizedTextSchema }),
    ),
    messageSchema(RESPONSE_TYPE.TIMELINE, timelineSchema),
    messageSchema(RESPONSE_TYPE.USER_MESSAGE, historyUserMessageSchema),
    z.object({ ...messageBase, type: z.literal(RESPONSE_TYPE.RESTART) }),
  ]),
);
