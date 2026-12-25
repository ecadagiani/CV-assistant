/** What the API sends to the page: the payloads of `send_responses`, and the conversation in the answer of /api/start. */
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

import { BUTTONS } from '#resources/constants/buttons.ts';

import type { Message } from '../../models/message/index.ts';
import type { ChatResponse } from './types.ts';

import { DEFAULT_LANGUAGE } from '../../config.ts';
import { RESPONSE_TYPE } from '../../constants.ts';
import { translateButton } from './buttons.ts';

/** The dates leave as Date objects, and JSON turns them into strings. */
export type SentResponses = ServerResponses<Date | string>;
type SentMessage = ServerMessage<Date | string>;

/** What is read in a message. The chat stored its responses, buttons and input as the contract types them: hence the `as`. */
type FormattedMessage = { _id: Types.ObjectId } & Pick<
  Message,
  'buttons' | 'createdAt' | 'generated' | 'input' | 'language' | 'languageSource' | 'responses' | 'userMessage'
>;

/** Its messages can be in any order. */
type FormattedConversation = { messages: FormattedMessage[] };

/** The id of one of the responses of a message. */
export function getSentResponseId(message: { _id: Types.ObjectId }, index: number): string {
  return `${String(message._id)}_response${String(index)}`;
}

/** What gave an answer its language, for the page to follow it. Nothing once the visitor has sent a later message. */
export function getLanguageSource(
  { createdAt, languageSource }: Pick<FormattedMessage, 'createdAt' | 'languageSource'>,
  { messages }: FormattedConversation,
): LanguageSource | undefined {
  return messages.some((message) => message.createdAt > createdAt) ? undefined : languageSource;
}

/** A complete answer. When the LLM wrote it, it completes the text that was streamed. */
export function formatAnswerToFront(message: FormattedMessage, conversation: FormattedConversation): SentResponses {
  return {
    buttons: message.buttons as ChatButton[],
    completesResponseId: message.generated ? getSentResponseId(message, 0) : undefined,
    input: message.input as ChatInput | null | undefined,
    language: message.language,
    languageSource: getLanguageSource(message, conversation),
    responses: formatResponses(message),
  };
}

/** An answer whose text is about to stream. */
export function formatStreamStartToFront(
  message: FormattedMessage,
  conversation: FormattedConversation,
): SentResponses {
  return {
    buttons: [],
    keepWaiting: true,
    language: message.language,
    languageSource: getLanguageSource(message, conversation),
    // the page shows it at once: after a pause, its text would have started
    responses: formatResponses(message).map((response) => ({ ...response, noDelay: true })),
  };
}

/** A conversation as the visitor left it, with their own messages. */
export function formatConversationToFront(conversation: FormattedConversation): SentResponses {
  const messages = _.sortBy(conversation.messages, 'createdAt');
  const lastAnswer = _.findLast(messages, ({ responses }) => responses.length > 0);
  return {
    buttons: (lastAnswer?.buttons ?? []) as ChatButton[],
    // the answer of an error has no input: Mongoose gives an object without type
    input: (lastAnswer?.input?.type ? lastAnswer.input : null) as ChatInput | null,
    language: lastAnswer?.language,
    languageSource: lastAnswer?.languageSource,
    responses: messages.flatMap((message) => [formatUserMessage(message), ...formatResponses(message)]),
  };
}

function formatUserMessage({ _id, createdAt, language, userMessage }: FormattedMessage): SentMessage {
  return {
    // the language that the chat found in the message, not the one of the page that sent it
    content: { content: userMessage?.content, language, type: userMessage?.type },
    date: createdAt,
    id: `${String(_id)}_user_message`,
    isUser: true,
    type: RESPONSE_TYPE.USER_MESSAGE,
  };
}

function formatResponses(message: FormattedMessage): SentMessage[] {
  return message.responses.map(({ content, type }, index) => {
    return {
      content,
      date: message.createdAt,
      id: getSentResponseId(message, index),
      isUser: false,
      type,
    } as SentMessage;
  });
}

type ErrorOptions = {
  buttons?: ChatButton[] | undefined;
  /** The streamed response that the error replaces. Without it, the error is a response of its own. */
  completesResponseId?: string | undefined;
  language?: string | undefined;
  languageSource?: LanguageSource | undefined;
  /** A translation key. */
  text?: string | undefined;
};

/** An error, without input: the page keeps its form, and what the visitor typed in it. */
export function formatErrorResponseToFront({
  buttons = [BUTTONS.SUMMARY, BUTTONS.EXPERIENCE, BUTTONS.SKILLS].map(translateButton) as ChatButton[],
  completesResponseId,
  language,
  languageSource,
  text = 'message:error',
}: ErrorOptions): SentResponses {
  return {
    buttons,
    completesResponseId,
    language,
    languageSource,
    responses: [
      {
        content: i18next.t(text, { lng: language ?? DEFAULT_LANGUAGE }),
        date: new Date(),
        id: completesResponseId ?? `error_${randomUUID()}`,
        type: RESPONSE_TYPE.TEXT_RESPONSE,
      },
    ],
  };
}

/** A message that asks for patience: the answer follows. */
export function formatWaitingMessageToFront(responses: ChatResponse[]): SentResponses {
  return {
    keepWaiting: true,
    responses: responses.map((response) => ({
      ...response,
      date: new Date(),
      id: `waiting_${randomUUID()}`,
      // the page shows it at once: after a pause, it could come below the answer
      noDelay: true,
    })),
  };
}
