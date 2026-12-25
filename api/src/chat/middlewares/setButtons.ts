import _ from 'lodash';

import { BUTTONS } from '#resources/constants/buttons.ts';
import { QUESTION_ID } from '#resources/constants/questionId.ts';
import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { SuggestedReply } from '../../controllers/llmController/tools/suggestReplies.ts';
import type { SelectionRules } from '../../controllers/responsesController/buttons.ts';
import type { MessageDocument, StoredButton } from '../../models/message/index.ts';
import type { ChatMessage, ChatMiddleware } from '../types.ts';

import { INPUT_TYPE, SUPPORTED_LANGUAGES } from '../../constants.ts';
import { getSuggestedReplies } from '../../controllers/llmController/tools/suggestReplies.ts';
import {
  buttonsByKey,
  findButtonKey,
  findButtonKeysOfQuestion,
  selectRandomButtons,
  translateButton,
} from '../../controllers/responsesController/buttons.ts';
import { getPreviousMessages } from '../previousMessages.ts';

/** The buttons of an answer, unless it needs none. */
const BUTTONS_COUNT = 3;

/** Proposes what to ask next. */
export const setButtons: ChatMiddleware = async ({ conversation, message }, next) => {
  message.buttons = chooseButtons(message, getPreviousMessages(conversation, message));
  await next();
};

export function chooseButtons(message: ChatMessage, previousMessages: MessageDocument[]): StoredButton[] {
  const { input, isInitiate, questionId, responseId } = message;
  const lastAnswer = previousMessages.at(-1);
  // the page was opened again: it finds its last buttons
  if (responseId === RESPONSE_ID.R_EMPTY && lastAnswer) return lastAnswer.buttons;
  if (isInitiate) return [BUTTONS.SUMMARY, BUTTONS.PDF_CV, BUTTONS.ALL_POSSIBILITIES].map(translateButton);
  if (isForm(input) || questionId === QUESTION_ID.Q_RESTART) return [];

  const rules = getSelectionRules(questionId, previousMessages);
  return responseId === RESPONSE_ID.R_LLM || responseId === RESPONSE_ID.R_LLM_QUOTA
    ? chooseLlmButtons(message, rules)
    : selectRandomButtons(BUTTONS_COUNT, rules).map(translateButton);
}

/** Whether a form takes the place of the text field. Mongoose gives an object without type when there is no input. */
function isForm(input: ChatMessage['input']): boolean {
  return (input?.type ?? INPUT_TYPE.DEFAULT) !== INPUT_TYPE.DEFAULT;
}

/** Never the question just asked, and preferably one that the visitor has neither asked nor seen on a button. */
function getSelectionRules(questionId: string | undefined, previousMessages: MessageDocument[]): SelectionRules {
  const proposedButtons = previousMessages.flatMap(({ buttons }) => buttons);
  return {
    avoidKeys: previousMessages.flatMap((previous) => findButtonKeysOfQuestion(previous.questionId)),
    forbiddenKeys: findButtonKeysOfQuestion(questionId),
    unrecommendedKeys: proposedButtons.flatMap(({ payload }) => findButtonKey(payload) ?? []),
  };
}

/**
 * Contact first, then the replies that the LLM suggests. The menu and a random button take the places left, all of them
 * when the quota is spent: they work without the LLM.
 */
function chooseLlmButtons(message: ChatMessage, { forbiddenKeys = [], ...rules }: SelectionRules): StoredButton[] {
  const suggestedReplies = getSuggestedReplies(message).filter(
    (reply) => 'text' in reply || !forbiddenKeys.includes(reply.button),
  );
  const randomButtons = selectRandomButtons(1, {
    ...rules,
    forbiddenKeys: [...forbiddenKeys, 'CONTACT_SIMPLE', 'ALL_POSSIBILITIES'],
  });
  const candidates = [
    translateButton(BUTTONS.CONTACT_SIMPLE),
    ...suggestedReplies.flatMap(toButton),
    ...[BUTTONS.ALL_POSSIBILITIES, ...randomButtons].map(translateButton),
  ];
  return _.uniqWith(candidates, haveSameText).slice(0, BUTTONS_COUNT);
}

/** Only a button of the resources has a payload: a question that the LLM wrote is sent as if it were typed. */
function toButton(reply: SuggestedReply): StoredButton[] {
  if ('text' in reply) return [{ text: { en: reply.text, fr: reply.text } }];
  const button = buttonsByKey[reply.button];
  return button ? [translateButton(button)] : [];
}

/** Whether two buttons read the same in one of the languages. */
function haveSameText({ text }: StoredButton, { text: otherText }: StoredButton): boolean {
  return SUPPORTED_LANGUAGES.some((language) => _.toLower(text?.[language]) === _.toLower(otherText?.[language]));
}
