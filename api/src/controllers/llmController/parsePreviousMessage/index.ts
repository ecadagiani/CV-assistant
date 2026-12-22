import type { Types } from 'mongoose';

import _ from 'lodash';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';
import RESPONSE_DATA from '#resources/constants/responsesData.ts';

import type { ConversationDocument } from '../../../models/conversation/index.ts';
import type { PreviousExchange } from '../chat/index.ts';

import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../../../constants.ts';
import { sliceAddEllipsis } from '../../../utils/string/index.ts';
import { cv } from '../../responsesController/layouts/cv/index.ts';
import { photo } from '../../responsesController/layouts/photo/index.ts';
import { skills } from '../../responsesController/layouts/skills/index.ts';
import { timeline } from '../../responsesController/layouts/timeline/index.ts';
import { getSettings } from '../../settingController/index.ts';
import { getDisplayedLayouts } from '../tools/displayLayout/index.ts';

/**
 * The content of the stored responses read here. The schema stores contents untyped (Mixed), so the casts
 * below trust what the chat saved.
 */
type TextContent = {
  text?: string | undefined;
  title?: string | undefined;
};

/** The marker of the layout that a prepared answer shows, if it shows one: the same as when the LLM displays it. */
function getPreparedMarker(responseId: string | undefined): string | undefined {
  const definition = responseId === undefined ? undefined : RESPONSE_DATA[responseId];
  if (!definition || !('responses' in definition)) return undefined;
  for (const template of definition.responses) {
    if ('handler' in template) continue;
    if (template.type === RESPONSE_TYPE.TIMELINE) return timeline.marker({ categories: template.categories });
    if (template.type === RESPONSE_TYPE.SKILLS) return skills.marker({});
    if (template.type === RESPONSE_TYPE.IMAGE) return photo.marker({});
    if (template.type === RESPONSE_TYPE.FILE) return cv.marker({});
  }
  return undefined;
}

/**
 * Turns the previous messages of a conversation into the exchanges given to the LLM as context.
 *
 * @param conversation - The conversation, whose messages with a response are read.
 * @param message - The current message, left out; its language chooses the text of the static responses.
 * @returns The exchanges, oldest first; the oldest ones are shortened further.
 */
export async function parsePreviousMessagesForLLM(
  conversation: Pick<ConversationDocument, 'findPreviousMessagesNotEmpty'>,
  message: { _id: Types.ObjectId; language?: string | undefined },
): Promise<PreviousExchange[]> {
  const previousMessages = await conversation.findPreviousMessagesNotEmpty(message._id);
  if (!previousMessages || previousMessages.length === 0) {
    return [];
  }
  const {
    LLM_PREVIOUS_MESSAGE_MAX_LENGTH,
    LLM_PREVIOUS_MESSAGE_SUMMARIZED_MAX_LENGTH,
    LLM_PREVIOUS_MESSAGES_MAX,
    LLM_PREVIOUS_MESSAGES_SUMMARIZED,
    USER_TEXT_MAX_LENGTH,
  } = await getSettings(
    'USER_TEXT_MAX_LENGTH',
    'LLM_PREVIOUS_MESSAGES_MAX',
    'LLM_PREVIOUS_MESSAGES_SUMMARIZED',
    'LLM_PREVIOUS_MESSAGE_SUMMARIZED_MAX_LENGTH',
    'LLM_PREVIOUS_MESSAGE_MAX_LENGTH',
  );
  return _.chain(previousMessages)
    .takeRight(LLM_PREVIOUS_MESSAGES_MAX) // retain only the last LLM_PREVIOUS_MESSAGES_MAX messages
    .map((previousMessage, index) => {
      const isMessageToSummarize = index < LLM_PREVIOUS_MESSAGES_SUMMARIZED;
      let userMessage = '';
      let assistantMessage = '';
      const { content: userContent, type: userMessageType } = previousMessage.userMessage ?? {};
      switch (userMessageType) {
        case USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL:
          userMessage = '--cancel_send_mail--';
          break;
        case USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND:
          userMessage =
            '--send_mail--' + `\n<body>${sliceAddEllipsis(userContent?.body ?? '', USER_TEXT_MAX_LENGTH)}</body>`;
          break;
        case USER_MESSAGE_TYPE.DEFAULT:
          userMessage = userContent?.text ?? '';
          break;
        case USER_MESSAGE_TYPE.INITIATE:
          userMessage = '--open_conversation--';
          break;
        default:
          return null;
      }

      switch (previousMessage.responseId) {
        case RESPONSE_ID.R_LLM_QUOTA:
        case RESPONSE_ID.R_LLM_TIMEOUT:
          return null;
        case RESPONSE_ID.R_PRIVACY_POLICY:
          assistantMessage = '<privacy_policy/>';
          break;
        case RESPONSE_ID.R_TERM_OF_USE:
          assistantMessage = '<term_of_use/>';
          break;
        default: {
          const preparedMarker = getPreparedMarker(previousMessage.responseId);
          if (preparedMarker) {
            assistantMessage = preparedMarker;
            break;
          }
          // the layouts that the LLM displayed follow its text as responses: a marker stands for each one
          const layoutMarkers = getDisplayedLayouts(previousMessage).map(({ layout, parameters }) =>
            layout.marker(parameters),
          );
          const responses =
            previousMessage.responseId === RESPONSE_ID.R_LLM
              ? previousMessage.responses.slice(0, 1)
              : previousMessage.responses;
          const parsedResponses = responses.map((response) => {
            switch (response.type) {
              case RESPONSE_TYPE.EVENT: {
                const { text, title } = response.content as TextContent;
                if (isMessageToSummarize) return `<event(${String(title)})/>`;
                return `<event(${String(title)})>${sliceAddEllipsis(text ?? '', LLM_PREVIOUS_MESSAGE_MAX_LENGTH)}</event>`;
              }
              case RESPONSE_TYPE.LLM_RESPONSE:
              case RESPONSE_TYPE.TEXT_WITH_IMAGE: {
                const { text } = response.content as TextContent;
                if (isMessageToSummarize) {
                  return sliceAddEllipsis(text ?? '', LLM_PREVIOUS_MESSAGE_SUMMARIZED_MAX_LENGTH);
                }
                return sliceAddEllipsis(text ?? '', LLM_PREVIOUS_MESSAGE_MAX_LENGTH);
              }
              case RESPONSE_TYPE.TEXT_RESPONSE: {
                // A text, or one text per language
                const content = response.content as Record<string, string | undefined> | string;
                const text = typeof content === 'object' ? content[message.language ?? ''] : content;
                if (isMessageToSummarize)
                  return sliceAddEllipsis(text ?? '', LLM_PREVIOUS_MESSAGE_SUMMARIZED_MAX_LENGTH);
                return sliceAddEllipsis(text ?? '', LLM_PREVIOUS_MESSAGE_MAX_LENGTH);
              }
              default:
                return 'unsuported';
            }
          });
          if (parsedResponses.includes('unsuported')) {
            return null;
          }
          assistantMessage = [...parsedResponses, ...layoutMarkers].join('\n');
          break;
        }
      }

      return {
        assistant: assistantMessage,
        user: userMessage,
      };
    })
    .compact()
    .value();
}
