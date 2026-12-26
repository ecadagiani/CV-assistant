/** The previous exchanges of a conversation, as the LLM reads them. */
import { RESPONSE_ID } from '#resources/constants/responseId.ts';
import { RESPONSE_DATA } from '#resources/constants/responsesData.ts';

import type { Message, StoredResponse } from '../../models/message/index.ts';

import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../../constants.ts';
import { QUOTA_SPENT_RESPONSE_IDS } from '../../models/message/quotaSpentResponseIds.ts';
import { sliceAddEllipsis } from '../../utils/string.ts';
import { photo } from '../responsesController/layouts/photo.ts';
import { getTemplateLayout, isLayoutTemplate } from '../responsesController/templateLayout.ts';
import { getSettings } from '../settingController/index.ts';
import { getDisplayedLayouts } from './tools/displayLayout.ts';

export type PreviousExchange = { assistant: string; user: string };

/** What the LLM needs of a message to go on with the conversation. */
export type PreviousMessage = Pick<Message, 'knowledges' | 'responseId' | 'responses' | 'toolCalls' | 'userMessage'>;

/** The questions that got these have no answer: read as words of the assistant, the texts would mislead the LLM. */
const NO_ANSWERS: (string | undefined)[] = [...QUOTA_SPENT_RESPONSE_IDS, RESPONSE_ID.R_LLM_TIMEOUT];

/** What stands for the prepared answers that are too long to repeat. */
const ANSWER_MARKERS: Partial<Record<string, string>> = {
  // a removed answer, still in stored conversations
  R_LOOKS_LIKE: photo.marker({}),
  [RESPONSE_ID.R_PRIVACY_POLICY]: '<privacy_policy/>',
  [RESPONSE_ID.R_TERM_OF_USE]: '<term_of_use/>',
};

/**
 * Turns the last LLM_PREVIOUS_MESSAGES_MAX messages that the LLM can use into exchanges, oldest first. The
 * LLM_PREVIOUS_MESSAGES_SUMMARIZED oldest places of this window hold shorter texts.
 */
export async function getHistory(
  previousMessages: PreviousMessage[],
  language: string | undefined,
): Promise<PreviousExchange[]> {
  const settings = await getSettings(
    'LLM_PREVIOUS_MESSAGE_MAX_LENGTH',
    'LLM_PREVIOUS_MESSAGE_SUMMARIZED_MAX_LENGTH',
    'LLM_PREVIOUS_MESSAGES_MAX',
    'LLM_PREVIOUS_MESSAGES_SUMMARIZED',
    'USER_TEXT_MAX_LENGTH',
  );
  const history: PreviousExchange[] = [];
  // from the most recent one: a message that the LLM cannot use takes no place in the window
  for (const message of previousMessages.toReversed()) {
    if (history.length >= settings.LLM_PREVIOUS_MESSAGES_MAX) break;
    const isSummary = history.length >= settings.LLM_PREVIOUS_MESSAGES_MAX - settings.LLM_PREVIOUS_MESSAGES_SUMMARIZED;
    const user = toUserText(message.userMessage, settings.USER_TEXT_MAX_LENGTH);
    const assistant = toAssistantText(message, {
      isSummary,
      language,
      maxLength: isSummary
        ? settings.LLM_PREVIOUS_MESSAGE_SUMMARIZED_MAX_LENGTH
        : settings.LLM_PREVIOUS_MESSAGE_MAX_LENGTH,
    });
    if (user !== undefined && assistant !== undefined) history.unshift({ assistant, user });
  }
  return history;
}

function toUserText(userMessage: Message['userMessage'], maxLength: number): string | undefined {
  switch (userMessage?.type) {
    case USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL:
      return '--cancel_send_mail--';
    case USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND:
      return `--send_mail--\n<body>${sliceAddEllipsis(userMessage.content?.body ?? '', maxLength)}</body>`;
    case USER_MESSAGE_TYPE.DEFAULT:
      return userMessage.content?.text ?? '';
    case USER_MESSAGE_TYPE.INITIATE:
      return '--open_conversation--';
    default:
      return undefined;
  }
}

type AnswerFormat = {
  /** Leaves only the titles of the events. */
  isSummary: boolean;
  /** Chooses the text of an answer stored in both languages. */
  language: string | undefined;
  maxLength: number;
};

function toAssistantText(message: PreviousMessage, format: AnswerFormat): string | undefined {
  if (!isAnswered(message)) return undefined;
  const { responseId = '', responses } = message;
  const marker = ANSWER_MARKERS[responseId] ?? getPreparedLayoutMarker(responseId);
  if (marker) return marker;

  // The text of the LLM comes first. What follows it is left out: the layouts, which their markers stand for, or the error
  // that cut it short
  const textResponses = isLlmText(responses[0]) ? responses.slice(0, 1) : responses;
  const texts = textResponses.map((response) => toText(response, format));
  if (texts.includes(undefined)) return undefined;
  const layoutMarkers = getDisplayedLayouts(message).map(({ layout, parameters }) => layout.marker(parameters));
  return [...texts, ...layoutMarkers].join('\n');
}

function isAnswered({ responseId, responses, userMessage }: PreviousMessage): boolean {
  if (responseId === RESPONSE_ID.R_ERROR) {
    // the visitor has read the start of an answer, or what became of their contact message
    return isLlmText(responses[0]) || userMessage?.type === USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND;
  }
  return !NO_ANSWERS.includes(responseId);
}

function isLlmText(response: StoredResponse | undefined): boolean {
  return response?.type === RESPONSE_TYPE.LLM_RESPONSE;
}

/** The marker of the layout that a prepared answer shows, if any: the same as when the LLM displays it. */
function getPreparedLayoutMarker(responseId: string): string | undefined {
  const definition = RESPONSE_DATA[responseId];
  if (!definition || !('responses' in definition)) return undefined;
  const template = definition.responses.find(isLayoutTemplate);
  if (!template) return undefined;
  const { layout, parameters } = getTemplateLayout(template);
  return layout.marker(parameters);
}

type TextContent = { text?: null | string; title?: string };

/** Undefined for a response without text, such as an image. The casts trust the contents that the chat stored. */
function toText({ content, type }: StoredResponse, format: AnswerFormat): string | undefined {
  switch (type) {
    case RESPONSE_TYPE.EVENT: {
      const { text, title = '' } = content as TextContent;
      if (format.isSummary) return `<event(${title})/>`;
      return `<event(${title})>${sliceAddEllipsis(text ?? '', format.maxLength)}</event>`;
    }
    case RESPONSE_TYPE.LLM_RESPONSE:
    case RESPONSE_TYPE.TEXT_WITH_IMAGE:
      return sliceAddEllipsis((content as TextContent).text ?? '', format.maxLength);
    case RESPONSE_TYPE.TEXT_RESPONSE: {
      const texts = content as null | Partial<Record<string, string>> | string | undefined;
      const text = typeof texts === 'string' ? texts : texts?.[format.language ?? ''];
      return sliceAddEllipsis(text ?? '', format.maxLength);
    }
    default:
      return undefined;
  }
}
