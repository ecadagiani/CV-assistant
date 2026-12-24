/** The conversation on the page as one value, for what replaces it whole: a restart, and the undo of it. */
import type { Getter } from 'jotai';

import { atom } from 'jotai';

import { INPUT_TYPE } from 'src/constants';

import { buttonsState } from './buttons';
import { answerState, conversationIdState } from './chat';
import { contactInputValueState, defaultInputValueState, EMPTY_CONTACT, inputTypeState } from './input';
import { messagesState, waitingMessageState } from './messages';

const readConversation = (get: Getter) => ({
  answer: get(answerState),
  buttons: get(buttonsState),
  contactFields: get(contactInputValueState),
  draft: get(defaultInputValueState),
  id: get(conversationIdState),
  input: get(inputTypeState),
  messages: get(messagesState),
  waitingMessage: get(waitingMessageState),
});

export type PageConversation = ReturnType<typeof readConversation>;

export const EMPTY_CONVERSATION: PageConversation = {
  answer: 'none',
  buttons: [],
  contactFields: EMPTY_CONTACT,
  draft: { value: '' },
  id: null,
  input: { data: {}, type: INPUT_TYPE.DEFAULT },
  messages: [],
  waitingMessage: null,
};

export const conversationState = atom(readConversation, (_get, set, conversation: PageConversation) => {
  set(answerState, conversation.answer);
  set(buttonsState, conversation.buttons);
  set(contactInputValueState, conversation.contactFields);
  set(defaultInputValueState, conversation.draft);
  set(conversationIdState, conversation.id);
  set(inputTypeState, conversation.input);
  set(messagesState, conversation.messages);
  set(waitingMessageState, conversation.waitingMessage);
});

/** The conversation that the last restart took away, for as long as the visitor can take it back. */
export const undoableConversationState = atom<null | PageConversation>(null);
