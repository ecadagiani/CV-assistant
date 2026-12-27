/**
 * The JSON that travels between the API and the client: a date is an ISO string, a MongoDB id a string.
 * An optional key is written `key?: T | undefined`, because the API builds these objects with
 * explicit `undefined` values that JSON.stringify drops.
 */
import type { INPUT_TYPE, Language, RESPONSE_TYPE, USER_MESSAGE_TYPE, UserMessageType } from './constants.ts';

/**
 * A text the server sends translated, or in every language when the visitor can still switch (greeting, headline,
 * buttons).
 */
export type LocalizedText = Record<Language, string> | string;

/**
 * A reply that the visitor can click. With a payload, the click sends it with the text, and the payload chooses the
 * answer. Without one, the text is a question that the LLM wrote: the click sends the text alone, as if it were typed.
 */
export type ChatButton = {
  payload?: string | undefined;
  text: LocalizedText;
};

export type FileContent = {
  fileType: string;
  name: string;
  url: string;
};

export type ImageContent = {
  alt: string;
  height?: number | undefined;
  id?: string | undefined;
  src: string;
  width?: number | undefined;
};

export type EventSkill = {
  id: string;
  name: string;
  text?: string | undefined;
  usageRatio?: number | undefined;
};

export type EventKind = 'study' | 'work';

/**
 * One entry of the career timeline. DateValue is `string` on the wire; the API, which builds events
 * from Date objects, uses `Date | string`.
 */
export type TimelineEvent<DateValue = string> = {
  captures?: string[] | undefined;
  /** Absent: the event is a point in time, not a period, unless it is `ongoing`. */
  end?: DateValue | undefined;
  id: string;
  /** Studies, or work of any sort. Absent, as in the events stored before the API sent it: work. */
  kind?: EventKind | undefined;
  /**
   * The period goes on today, from `start` to the current month. Read only without `end`: `end` wins,
   * and an event with both is a period that ended.
   */
  ongoing?: boolean | undefined;
  projectLink?: string | undefined;
  skills?: EventSkill[] | undefined;
  start: DateValue;
  summarizedText?: string | undefined;
  text: string;
  title: string;
  withEventDetail?: boolean | undefined;
  withSkillsDetails?: boolean | undefined;
};

export type TimelineContent<DateValue = string> = {
  events: TimelineEvent<DateValue>[];
  params?: { skipMinLength?: number | undefined } | undefined;
};

export type SkillItem = {
  highlight?: boolean | undefined;
  name: string;
  score: number;
  tooltipText?: string | undefined;
};

export type SkillCategory = {
  key: string;
  /** Lines drawn between two cells of the grid, named like the keys of `skills`. */
  links: { from: string; to: string }[];
  /** Keyed by the cell of the grid: a column letter and a row number, such as `B2`. */
  skills: Record<string, { item: SkillItem; variant?: SkillItem | undefined }>;
};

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
 * purpose. Its language is the one of its answers, absent when none was stored. A message stored
 * without a visitor message comes back with an empty content.
 */
export type HistoryUserMessage = {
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
};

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
} & ResponseBody<DateValue>;

/** The form the client shows under the conversation, with the values to put back in it. */
export type ChatInput =
  | {
      data: { body?: string | undefined; email?: string | undefined; name?: string | undefined };
      /** The field of `data` that the server does not accept: no email can be sent to that address. */
      refusedField?: 'email' | undefined;
      type: typeof INPUT_TYPE.CONTACT_SIMPLE;
    }
  | { data: Record<string, never>; type: typeof INPUT_TYPE.DEFAULT };

/**
 * What gave an answer its language, when it is not only the one that the question was sent in. `request`: the visitor
 * asked for it in the chat, which is a choice as good as the one that they make with the page. `detection`: they only
 * wrote in it, or in one that the site does not speak, which is answered in English.
 */
export type LanguageSource = 'detection' | 'request';

/**
 * Payload of `send_responses`, and the conversation part of the answer of /api/start.
 *
 * Every answer is one `send_responses`, except the one that the LLM writes for this visitor, sent in three steps:
 * 1. `send_responses` with `keepWaiting`, no buttons, and one LLM_RESPONSE whose text is empty;
 * 2. `send_stream`, several times: the text of that response so far, `isDone` with the last one;
 * 3. `send_responses` without `keepWaiting`, with `completesResponseId`: the complete message. Its first response has the
 *    id of step 1 and replaces it, the layouts that the LLM displays follow, with the final buttons and input.
 * When the LLM fails after some text is shown, step 3 is an error response with a new id, and the text stays: /api/start
 * then gives back the text and the error, as two responses of one message, each with its own id. When no text is shown,
 * or the LLM ends without any, the error response takes the id of step 1 and replaces the empty one, also in /api/start.
 */
export type ServerResponses<DateValue = string> = {
  buttons?: ChatButton[] | undefined;
  /**
   * Only in the complete message of a streamed answer (step 3): the id of the response whose text was streamed, which
   * is the first of `responses`. When the client no longer shows that response, because the visitor reset the chat, or
   * shows a message of the visitor after it, the message is late: the client updates what it shows, and ignores the rest.
   */
  completesResponseId?: string | undefined;
  /** Without it, as in the answer of an error, the client keeps the form that is on the page. */
  input?: ChatInput | null | undefined;
  /** The server is still working, another `send_responses` follows: the client keeps its loader and its input disabled. */
  keepWaiting?: boolean | undefined;
  /** The language of the answer, or of the last one in /api/start. */
  language?: string | undefined;
  /**
   * Absent in a greeting, in an answer that repeats the language of its question, and in one that comes once the visitor
   * has asked something else: the page then keeps its own.
   */
  languageSource?: LanguageSource | undefined;
  responses: ServerMessage<DateValue>[];
};

/** Body of POST /api/start. */
export type StartRequest = {
  allConversations: boolean;
  conversationId: null | string;
  language: string;
  /** The `o` query parameter of the page, null without one. */
  origin: null | string;
  /** Null for a new visitor. */
  userSecret: null | string;
};

/** Answer of POST /api/start. */
export type StartResponse<DateValue = string> = {
  conversationId: string;
  /** The lines under the name of the owner of the CV, one per `\n`. Absent when the resources have no such text. */
  headline?: LocalizedText | undefined;
  /** What the browser keeps to open the conversations of this visitor again. Whoever holds it reads them. */
  userSecret: string;
} & ServerResponses<DateValue>;

/** Payload of `send_stream`: the whole text of the streamed reply so far (see ServerResponses). */
export type StreamChunk = {
  content: string;
  /** The text is complete: the complete message follows, with its layouts, its buttons and its input. */
  isDone: boolean;
  /** The id of the response that streams, as in `completesResponseId`. Pages opened before a deploy read this name. */
  messageId: string;
};
