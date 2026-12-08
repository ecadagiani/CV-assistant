/**
 * The JSON that travels between the API and the client: a date is an ISO string, a MongoDB id a string.
 * An optional key is written `key?: T | undefined`, because the API builds these objects with
 * explicit `undefined` values that JSON.stringify drops.
 */
import type { INPUT_TYPE, RESPONSE_TYPE, USER_MESSAGE_TYPE, UserMessageType } from './constants.ts';

/** A text the server sends translated, or in both languages when the visitor can still switch (greeting, buttons). */
export type LocalizedText = { en: string; fr: string } | string;

export interface ChatButton {
  payload: string;
  text: LocalizedText;
}

export interface FileContent {
  fileType: string;
  name: string;
  url: string;
}

export interface ImageContent {
  alt: string;
  height?: number | undefined;
  id?: string | undefined;
  src: string;
  width?: number | undefined;
}

export interface EventSkill {
  color?: string | undefined;
  icon: string;
  iconOutlined?: string | undefined;
  id: string;
  name: string;
  text?: string | undefined;
  usageRatio?: number | undefined;
}

/**
 * One entry of the career timeline. DateValue is `string` on the wire; the API, which builds events
 * from Date objects, uses `Date | string`.
 */
export interface TimelineEvent<DateValue = string> {
  captures?: string[] | undefined;
  capturesOptions?: { width?: string | undefined } | undefined;
  color?: string | undefined;
  /** Absent: the event is a point in time, not a period. */
  end?: DateValue | undefined;
  icon?: string | undefined;
  iconAlt?: string | undefined;
  id: string;
  projectLink?: string | undefined;
  skills?: EventSkill[] | undefined;
  start: DateValue;
  summarizedText?: string | undefined;
  text: string;
  timelinePosition: number;
  title: string;
  titleLine?: string | undefined;
  withEventDetail?: boolean | undefined;
  withSkillsDetails?: boolean | undefined;
}

export interface TimelineContent<DateValue = string> {
  events: TimelineEvent<DateValue>[];
  params?:
    | {
        skipKeepEndMonth?: boolean | undefined;
        skipKeepStartMonth?: boolean | undefined;
        skipMinLength?: number | undefined;
      }
    | undefined;
}

export interface SkillItem {
  highlight?: boolean | undefined;
  image: string;
  name: string;
  score: number;
  shrinkText?: boolean | undefined;
  tooltipText?: string | undefined;
  transformImageSize?: number | undefined;
}

export interface SkillCategory {
  key: string;
  /** Lines drawn between two cells of the grid, named like the keys of `skills`. */
  links: { from: string; to: string }[];
  /** Keyed by the cell of the grid: a column letter and a row number, such as `B2`. */
  skills: Record<string, { item: SkillItem; variant?: SkillItem | undefined }>;
}

/** What the client sends on `send_userMessage`. */
export type UserMessage =
  | {
      content: { body: string; email: string; name: string };
      language: string;
      type: typeof USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND;
    }
  | {
      content: { payload?: string | undefined; text?: string | undefined };
      language: string;
      type: typeof USER_MESSAGE_TYPE.DEFAULT;
    }
  | {
      content: Record<string, never>;
      language: string;
      type: typeof USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL;
    };

/**
 * A visitor message as the history gives it back, read from the database: looser than UserMessage on
 * purpose. An INITIATE message has no language, and a message stored without a visitor message
 * comes back as `{ content: {} }`.
 */
export interface HistoryUserMessage {
  content?:
    | {
        body?: string | undefined;
        email?: string | undefined;
        name?: string | undefined;
        payload?: string | undefined;
        text?: string | undefined;
      }
    | undefined;
  language?: string | undefined;
  type?: undefined | UserMessageType;
}

/** One reply of the bot, as the server builds, stores and sends it: `content` depends on `type`. */
export type ResponseBody<DateValue = string> =
  | { content: { isVerified: boolean; text: string }; type: typeof RESPONSE_TYPE.LLM_RESPONSE }
  | {
      content: { picture: string; pictureAlt: string; text: LocalizedText };
      type: typeof RESPONSE_TYPE.TEXT_WITH_IMAGE;
    }
  | { content: FileContent; type: typeof RESPONSE_TYPE.FILE }
  | { content: HistoryUserMessage; type: typeof RESPONSE_TYPE.USER_MESSAGE }
  | { content: ImageContent; type: typeof RESPONSE_TYPE.IMAGE }
  | { content: LocalizedText; type: typeof RESPONSE_TYPE.TEXT_RESPONSE }
  | { content: SkillCategory[]; type: typeof RESPONSE_TYPE.SKILLS }
  | { content: TimelineContent<DateValue>; type: typeof RESPONSE_TYPE.TIMELINE }
  | { content: TimelineEvent<DateValue>; type: typeof RESPONSE_TYPE.EVENT }
  | { type: typeof RESPONSE_TYPE.RESTART };

/**
 * A reply of the bot, or a past visitor message, as one entry of `responses`.
 * DateValue is `string` on the wire; the API passes `Date | string`, since JSON turns its dates into strings.
 */
export type ServerMessage<DateValue = string> = {
  date: DateValue;
  id: string;
  /** True for a visitor message, which only the history of /api/start holds. */
  isUser?: boolean | undefined;
  /** The client shows the message without the pause it puts between two messages. */
  noDelay?: boolean | undefined;
  /** The client does not scroll to the message. */
  noScroll?: boolean | undefined;
} & ResponseBody<DateValue>;

/** The form the client shows under the conversation, with the values to put back in it. */
export type ChatInput =
  | {
      data: { body?: string | undefined; email?: string | undefined; name?: string | undefined };
      type: typeof INPUT_TYPE.CONTACT_SIMPLE;
    }
  | { data: Record<string, never>; type: typeof INPUT_TYPE.DEFAULT };

/** Payload of `send_responses`, and the conversation part of the answer of /api/start. */
export interface ServerResponses<DateValue = string> {
  buttons?: ChatButton[] | undefined;
  input?: ChatInput | null | undefined;
  /** The server is still working: the client keeps its loader and its input disabled. */
  keepWaiting?: boolean | undefined;
  language?: string | undefined;
  responses: ServerMessage<DateValue>[];
}

/** Body of POST /api/start. */
export interface StartRequest {
  allConversations: boolean;
  conversationId: null | string;
  language: string;
  /** The `o` query parameter of the page, null without one. */
  origin: null | string;
  userId: null | string;
}

/** Answer of POST /api/start. */
export interface StartResponse<DateValue = string> extends ServerResponses<DateValue> {
  conversationId: string;
  userId: string;
}

/** Payload of `send_stream`: the whole text of the streamed reply so far. */
export interface StreamChunk {
  content: string;
  isDone: boolean;
  messageId: string;
}
