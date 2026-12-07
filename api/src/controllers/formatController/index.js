import i18next from 'i18next';
import _ from 'lodash';
import { randomUUID } from 'node:crypto';

import { PAYLOADS } from '#resources/constants/payloads.js';

import { INPUT_TYPE, RESPONSE_TYPE } from '../../constants.js';

export const getMessageId = (message, index) => `${message._id}_response${index}`;

// format one bot response
export const formatResponseToFront = (message) => (response, index) => ({
  content: response.content,
  date: message.createdAt,
  id: getMessageId(message, index),
  isUser: false,
  noDelay: response.noDelay,
  noScroll: response.noScroll,
  type: response.type,
});

// format one bot response to front, but add input and buttons
export const formatModelMessageToFront = (message) => ({
  buttons: message.buttons,
  input: message.input,
  language: message.language,
  responses: message.responses.map(formatResponseToFront(message)),
});
// format all messages from one conversation to front, with user messages and bot responses
export const formatConversationToFront = (conversation) => {
  const messages = _.sortBy(conversation.messages, 'createdAt');
  const formattedMessages = _.flatMap(messages, (message) => [
    {
      // user message
      content: message.userMessage,
      date: message.createdAt,
      id: `${message._id}_user_message`,
      isUser: true,
      type: RESPONSE_TYPE.USER_MESSAGE,
    },
    // bot responses
    ...message.responses.map(formatResponseToFront(message)),
  ]);
  // get the last message with bot responses to find buttons and input
  const lastServerResponse = _.last(messages.filter(({ responses }) => responses.length > 0));
  return {
    buttons: lastServerResponse?.buttons || [],
    input: lastServerResponse?.input || null,
    responses: formattedMessages,
  };
};

export const formatErrorResponseToFront = ({ buttons, input, language, text } = {}) => ({
  buttons: buttons || [
    {
      payload: PAYLOADS.WHO_IS_EDEN,
      text: {
        en: i18next.t('button:who_is_eden', { lng: 'en' }),
        fr: i18next.t('button:who_is_eden', { lng: 'fr' }),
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
  input: input || { data: {}, type: INPUT_TYPE.DEFAULT },
  responses: [
    {
      content: i18next.t(text || 'message:error', { lng: language }),
      date: new Date().toISOString(),
      id: `error_${randomUUID()}`,
      type: RESPONSE_TYPE.TEXT_RESPONSE,
    },
  ],
});

/**
 * Formats the waiting message to be sent to the front-end.
 *
 * @param {Array<{content: string, type: string}>} responses - The array of response objects.
 * @returns {Object} The formatted waiting message object.
 */
export const formatWaitingMessageToFront = (responses) => ({
  keepWaiting: true,
  responses: responses.map((r) => ({
    ...r,
    date: new Date().toISOString(),
    id: `waiting_${randomUUID()}`,
  })),
});
