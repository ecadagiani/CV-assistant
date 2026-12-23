/**
 * Validation of one message of the server, whatever it shows. Each schema is checked against its type of the contract by
 * `matches`, so the two cannot drift apart.
 */
import * as z from 'zod/mini';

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
import { matches } from 'src/utils/schema';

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
    color: z.optional(z.string()),
    icon: z.string(),
    iconOutlined: z.optional(z.string()),
    id: z.string(),
    name: z.string(),
    text: z.optional(z.string()),
    usageRatio: z.optional(z.number()),
  }),
);

const timelineEventSchema = matches<TimelineEvent>()(
  z.object({
    captures: z.optional(z.array(z.string())),
    capturesOptions: z.optional(z.object({ width: z.optional(z.string()) })),
    color: z.optional(z.string()),
    end: z.optional(z.string()),
    icon: z.optional(z.string()),
    iconAlt: z.optional(z.string()),
    id: z.string(),
    kind: z.optional(z.enum(['study', 'work'])),
    ongoing: z.optional(z.boolean()),
    projectLink: z.optional(z.string()),
    skills: z.optional(z.array(eventSkillSchema)),
    start: z.string(),
    summarizedText: z.optional(z.string()),
    text: z.string(),
    timelinePosition: z.number(),
    title: z.string(),
    titleLine: z.optional(z.string()),
    withEventDetail: z.optional(z.boolean()),
    withSkillsDetails: z.optional(z.boolean()),
  }),
);

const timelineSchema = matches<TimelineContent>()(
  z.object({
    events: z.array(timelineEventSchema),
    params: z.optional(
      z.object({
        skipKeepEndMonth: z.optional(z.boolean()),
        skipKeepStartMonth: z.optional(z.boolean()),
        skipMinLength: z.optional(z.number()),
      }),
    ),
  }),
);

const skillItemSchema = matches<SkillItem>()(
  z.object({
    highlight: z.optional(z.boolean()),
    image: z.string(),
    name: z.string(),
    score: z.number(),
    shrinkText: z.optional(z.boolean()),
    tooltipText: z.optional(z.string()),
    transformImageSize: z.optional(z.number()),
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
  noScroll: z.optional(z.boolean()),
};

export const serverMessageSchema = matches<ServerMessage>()(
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
