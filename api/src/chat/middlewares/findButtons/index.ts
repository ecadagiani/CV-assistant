import i18next from 'i18next';
import _ from 'lodash';

import { BUTTONS } from '#resources/constants/buttons.ts';
import { INTENTS } from '#resources/constants/intents.ts';
import { PAYLOADS } from '#resources/constants/payloads.ts';
import { QUESTION_ID, QUESTION_ID_MAP } from '#resources/constants/questionId.ts';
import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { SuggestedReply } from '../../../controllers/llmController/tools/suggestReplies/index.ts';
import type { PopulatedConversation } from '../../../models/conversation/index.ts';
import type { StoredButton } from '../../../models/message/index.ts';
import type { ButtonData } from '../../../resourceShapes.ts';
import type { ChatMessage, ChatMiddleware } from '../../types.ts';

import { SUPPORTED_LANGUAGES, USER_MESSAGE_TYPE } from '../../../constants.ts';
import { getDisplayedLayouts } from '../../../controllers/llmController/tools/displayLayout/index.ts';
import { getSuggestedReplies } from '../../../controllers/llmController/tools/suggestReplies/index.ts';

/** The buttons of an answer, unless it needs none. */
const BUTTONS_COUNT = 3;

const buttonsByKey: Record<string, ButtonData> = BUTTONS;

/** The key of the button that sends a payload, if there is one. */
export function getButtonsIdFromPayload(payload: string | undefined): string | undefined {
  return Object.keys(buttonsByKey).find((key) => buttonsByKey[key]?.payload === payload);
}

/** For each payload that leads to a question, the key of its button or undefined. */
export function getButtonsIdFromQuestionId(questionId: string | undefined): (string | undefined)[] {
  const questionIdEntry = questionId === undefined ? undefined : QUESTION_ID_MAP[questionId];
  if (questionIdEntry) {
    return questionIdEntry.payloads.map(getButtonsIdFromPayload);
  }
  return [];
}

type SelectionRules = {
  /** Keys to remove if possible, but strongly avoid them. */
  avoidKeys?: string[] | undefined;
  /** Keys to never include. */
  forbiddenKeys?: string[] | undefined;
  /** Keys to remove if possible, but not strongly avoid them. */
  unrecommendedKeys?: string[] | undefined;
};

/** Picks buttons at random, leaving out the keys of the rules as far as enough buttons remain. */
export function selectRandomButtons(
  quantity: number,
  { avoidKeys = [], forbiddenKeys = [], unrecommendedKeys = [] }: SelectionRules,
): ButtonData[] {
  let buttonsKeys = Object.keys(buttonsByKey);
  const avoidCopy = _.shuffle(avoidKeys);
  const unrecommendedCopy = _.shuffle(unrecommendedKeys);

  // Remove forbidden buttons
  buttonsKeys = buttonsKeys.filter((key) => !forbiddenKeys.includes(key));

  // Calculate the maximum number of buttons we can remove
  const maxRemovable = buttonsKeys.length - quantity;

  // Trim unrecommendedCopy and avoidCopy if they're too large
  if (unrecommendedCopy.length + avoidCopy.length > maxRemovable) {
    const totalToRemove = unrecommendedCopy.length + avoidCopy.length - maxRemovable;
    const unrecommendedToRemove = Math.min(unrecommendedCopy.length, totalToRemove);
    const avoidToRemove = Math.min(avoidCopy.length, totalToRemove - unrecommendedToRemove);

    unrecommendedCopy.splice(0, unrecommendedToRemove);
    avoidCopy.splice(0, avoidToRemove);
  }

  // Remove unrecommended buttons
  buttonsKeys = buttonsKeys.filter((key) => !unrecommendedCopy.includes(key));

  // Remove avoid buttons
  buttonsKeys = buttonsKeys.filter((key) => !avoidCopy.includes(key));

  // Shuffle the remaining keys
  buttonsKeys = _.shuffle(buttonsKeys);

  const randomButtons: ButtonData[] = [];
  for (const key of buttonsKeys.slice(0, Math.max(quantity, 0))) {
    const button = buttonsByKey[key];
    if (button) randomButtons.push(button);
  }
  return randomButtons;
}

/** Gives each button its text in both languages: a button of the resources has a translation key. */
export function translateButtons(buttons: (ButtonData | StoredButton)[]): StoredButton[] {
  return buttons.map((button) => {
    const { text } = button;
    const translated = typeof text === 'object' ? text : undefined;
    // eslint-disable-next-line @typescript-eslint/no-base-to-string -- only read for a key: a stored button has both texts
    const key = `button:${String(text)}`;
    /* eslint-disable @typescript-eslint/prefer-nullish-coalescing -- an empty text is translated again */
    return {
      ...button,
      text: {
        en: translated?.en || i18next.t(key, { lng: 'en' }),
        fr: translated?.fr || i18next.t(key, { lng: 'fr' }),
      },
    };
    /* eslint-enable @typescript-eslint/prefer-nullish-coalescing */
  });
}

/** The button of a reply of the LLM. Only the resources give a payload: a question that the LLM wrote has none. */
function toButton(reply: SuggestedReply): (ButtonData | StoredButton)[] {
  if ('text' in reply) return [{ text: { en: reply.text, fr: reply.text } }];
  const button = buttonsByKey[reply.button];
  return button ? [button] : [];
}

/** Whether two translated buttons read the same in one of the languages. */
function haveSameText({ text }: StoredButton, { text: other }: StoredButton): boolean {
  return SUPPORTED_LANGUAGES.some((language) => _.toLower(text?.[language]) === _.toLower(other?.[language]));
}

const getButtons = async (
  conversation: PopulatedConversation,
  message: ChatMessage,
): Promise<(ButtonData | StoredButton)[]> => {
  const {
    error,
    intent,
    isInitiate = false,
    isLongTimeNoSee = false,
    isNewConversation = false,
    isNewUser = false,
    questionId,
    responseId,
    userMessage,
  } = message;
  if (isInitiate) {
    if (isNewUser || isNewConversation || isLongTimeNoSee) {
      return [BUTTONS.SUMMARY, BUTTONS.PDF_CV, BUTTONS.ALL_POSSIBILITIES];
    }
    // if initiate and not new user or conversation, re-send the previous message buttons
    const previousMessage = await conversation.findLastMessageNotEmpty(message._id);
    if (previousMessage) return previousMessage.buttons;
  }
  if (userMessage.content?.payload === PAYLOADS.CONTACT_SIMPLE) return [];
  if (intent?.displayName === INTENTS.Q_CONTACT_SIMPLE) return [];
  if (questionId === QUESTION_ID.Q_RESTART) return [];
  // under a form, as after the contact button
  if (getDisplayedLayouts(message).some(({ layout }) => layout.input)) return [];

  if (error?.name) {
    if (userMessage.type === USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND) {
      return [];
    }
  }

  const forbiddenKeys = _.chain(getButtonsIdFromQuestionId(message.questionId)).compact().uniq().value();

  // Find button keys to avoid, based on previous user questions
  const avoidKeys = _.chain(conversation.messages)
    .filter((msg) => Boolean(msg.questionId))
    .flatMap((msg) => getButtonsIdFromQuestionId(msg.questionId))
    .compact()
    .uniq()
    .value();

  // Find unrecommended keys based on previously sent buttons
  const unrecommendedKeys = _.chain(conversation.messages)
    .flatMap((msg) => msg.buttons)
    // return for each item, the corresponding button key if it exists, or undefined
    .map((button) => getButtonsIdFromPayload(button.payload))
    .filter((key) => key === undefined || !avoidKeys.includes(key)) // remove avoid keys
    .compact()
    .uniq()
    .value();

  // Contact first, then the replies of the LLM. The menu and a random button fill the places left, all of them when the
  // quota is spent: contact and menu work without the LLM.
  if (responseId === RESPONSE_ID.R_LLM || responseId === RESPONSE_ID.R_LLM_QUOTA) {
    const suggestedButtons = getSuggestedReplies(message)
      .filter((reply) => 'text' in reply || !forbiddenKeys.includes(reply.button))
      .flatMap(toButton);
    const candidates = [
      BUTTONS.CONTACT_SIMPLE,
      ...suggestedButtons,
      BUTTONS.ALL_POSSIBILITIES,
      ...selectRandomButtons(BUTTONS_COUNT - 2, {
        avoidKeys,
        forbiddenKeys: [...forbiddenKeys, 'CONTACT_SIMPLE', 'ALL_POSSIBILITIES'],
        unrecommendedKeys,
      }),
    ];
    return _.uniqWith(translateButtons(candidates), haveSameText).slice(0, BUTTONS_COUNT);
  }

  return selectRandomButtons(BUTTONS_COUNT, { avoidKeys, forbiddenKeys, unrecommendedKeys });
};

const findButtonsMiddleware: ChatMiddleware = (_socket, conversation) => (next) => async (message) => {
  const buttons = await getButtons(conversation, message);
  message.buttons = translateButtons(buttons);
  await next(message);
};

export default findButtonsMiddleware;
