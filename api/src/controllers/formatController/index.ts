import type {
  ChatButton,
  ChatInput,
  LanguageSource,
  ServerMessage,
  ServerResponses,
} from '@cv-assistant/contract/payloads.ts';
import type { Types } from 'mongoose';

import i18next from 'i18next';
import _ from 'lodash';
import { randomUUID } from 'node:crypto';

import { PAYLOADS } from '#resources/constants/payloads.ts';

import type { Message, StoredResponse } from '../../models/message/index.ts';
import type { ChatResponse } from '../responsesController/types.ts';

import { DEFAULT_LANGUAGE } from '../../config/index.ts';
import { RESPONSE_TYPE } from '../../constants.ts';

/** What goes to the client: the dates leave as Date objects, and JSON turns them into strings. */
export type SentResponses = ServerResponses<Date | string>;
type SentMessage = ServerMessage<Date | string>;

/** What the functions below read in a message. */
type FormattedMessage = {
  _id: Types.ObjectId;
} & Pick<
  Message,
  'buttons' | 'createdAt' | 'generated' | 'input' | 'language' | 'languageSource' | 'responses' | 'userMessage'
>;

/** What the functions below read in a conversation: its messages, in any order. */
type FormattedConversation = { messages: FormattedMessage[] };

export const getMessageId = (message: { _id: Types.ObjectId }, index: number): string =>
  `${String(message._id)}_response${String(index)}`;

/*
 * The responses, the buttons and the input of a message were built by the chat as the contract types them,
 * then stored by Mongoose, which checks none of it: the `as` below trust what the database gives back.
 */

// format one bot response
export const formatResponseToFront =
  (message: FormattedMessage) =>
  (response: StoredResponse, index: number): SentMessage =>
    ({
      content: response.content,
      date: message.createdAt,
      id: getMessageId(message, index),
      isUser: false,
      noDelay: response.noDelay,
      type: response.type,
    }) as SentMessage;

/**
 * What gave an answer its language. Nothing once the visitor has sent another message, when the answer comes late: the
 * page follows the last thing that they did.
 */
export const getLanguageSource = (
  { createdAt, languageSource }: Pick<FormattedMessage, 'createdAt' | 'languageSource'>,
  { messages }: FormattedConversation,
): LanguageSource | undefined =>
  messages.some((message) => message.createdAt > createdAt) ? undefined : languageSource;

// format one bot response to front, but add input and buttons
// an answer that the LLM generated was streamed before: the message completes its text
export const formatModelMessageToFront = (
  message: FormattedMessage,
  conversation: FormattedConversation,
): SentResponses => ({
  buttons: message.buttons as ChatButton[],
  completesResponseId: message.generated ? getMessageId(message, 0) : undefined,
  input: message.input as ChatInput | null | undefined,
  language: message.language,
  languageSource: getLanguageSource(message, conversation),
  responses: message.responses.map(formatResponseToFront(message)),
});

/**
 * Formats the message of an answer whose text is about to stream: the client shows it without buttons and keeps
 * waiting, until the complete message replaces it. Without delay, or the client could show it after its own text.
 */
export const formatStreamStartToFront = (
  message: FormattedMessage,
  conversation: FormattedConversation,
): SentResponses => ({
  buttons: [],
  keepWaiting: true,
  language: message.language,
  languageSource: getLanguageSource(message, conversation),
  responses: message.responses.map((response, index) => ({
    ...formatResponseToFront(message)(response, index),
    noDelay: true,
  })),
});

// format all messages from one conversation to front, with user messages and bot responses
export const formatConversationToFront = (conversation: FormattedConversation): SentResponses => {
  const messages = _.sortBy(conversation.messages, 'createdAt');
  const formattedMessages = _.flatMap(messages, (message): SentMessage[] => [
    {
      // the visitor sends the language of the page: the one of the message is what the chat found in it, and answered in
      content: {
        content: message.userMessage?.content,
        language: message.language,
        type: message.userMessage?.type,
      },
      date: message.createdAt,
      id: `${String(message._id)}_user_message`,
      isUser: true,
      type: RESPONSE_TYPE.USER_MESSAGE,
    },
    // bot responses
    ...message.responses.map(formatResponseToFront(message)),
  ]);
  // get the last message with bot responses to find buttons, input and language
  const lastServerResponse = _.last(messages.filter(({ responses }) => responses.length > 0));
  return {
    buttons: (lastServerResponse?.buttons ?? []) as ChatButton[],
    // Mongoose gives an object without type for an error answer, which has no input
    input: (lastServerResponse?.input?.type ? lastServerResponse.input : null) as ChatInput | null,
    language: lastServerResponse?.language,
    languageSource: lastServerResponse?.languageSource,
    responses: formattedMessages,
  };
};

type ErrorResponseOptions = {
  buttons?: ChatButton[] | undefined;
  /** The id of the streamed response that the error replaces. Without it, the error is a response of its own. */
  completesResponseId?: string | undefined;
  language?: string | undefined;
  languageSource?: LanguageSource | undefined;
  /** The translation key of the text, `message:error` by default. */
  text?: string | undefined;
};

/** Without input: the client keeps the form that is on the page, and what the visitor typed in it. */
export const formatErrorResponseToFront = ({
  buttons,
  completesResponseId,
  language,
  languageSource,
  text,
}: ErrorResponseOptions = {}): SentResponses => ({
  buttons: buttons ?? [
    {
      payload: PAYLOADS.SUMMARY,
      text: {
        en: i18next.t('button:summary', { lng: 'en' }),
        fr: i18next.t('button:summary', { lng: 'fr' }),
      },
    },
    {
      payload: PAYLOADS.EXPERIENCE,
      text: {
        en: i18next.t('button:experience', { lng: 'en' }),
        fr: i18next.t('button:experience', { lng: 'fr' }),
      },
    },
    {
      payload: PAYLOADS.SKILLS,
      text: {
        en: i18next.t('button:skills', { lng: 'en' }),
        fr: i18next.t('button:skills', { lng: 'fr' }),
      },
    },
  ],
  completesResponseId,
  language,
  languageSource,
  responses: [
    {
      // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing -- an empty text gives the default too
      content: i18next.t(text || 'message:error', { lng: language ?? DEFAULT_LANGUAGE }),
      date: new Date().toISOString(),
      id: completesResponseId ?? `error_${randomUUID()}`,
      type: RESPONSE_TYPE.TEXT_RESPONSE,
    },
  ],
});

/**
 * Formats the waiting message to be sent to the front-end. Without delay, or the client could show it after the text of
 * the LLM, which may start right behind it.
 *
 * @param responses - The responses that tell the visitor to wait.
 * @returns The payload of `send_responses`, which keeps the client waiting.
 */
export const formatWaitingMessageToFront = (responses: ChatResponse[]): SentResponses => ({
  keepWaiting: true,
  responses: responses.map((r) => ({
    ...r,
    date: new Date().toISOString(),
    id: `waiting_${randomUUID()}`,
    noDelay: true,
  })),
});
