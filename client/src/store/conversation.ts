/** The conversation on the page as one value, for what replaces it whole: a restart, and the undo of it. */
import type { Getter } from 'jotai';

import { atom } from 'jotai';

import { INPUT_TYPE } from 'src/constants';

import { answerState } from './answer';
import { conversationIdState } from './identity';
import { contactInputValueState, currentInputState, EMPTY_CONTACT, questionValueState } from './input';
import { messagesState, waitingMessageState } from './messages';
import { repliesState } from './replies';

const readConversation = (get: Getter) => ({
  answer: get(answerState),
  buttons: get(repliesState),
  contactFields: get(contactInputValueState),
  draft: get(questionValueState),
  id: get(conversationIdState),
  input: get(currentInputState),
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
  set(repliesState, conversation.buttons);
  set(contactInputValueState, conversation.contactFields);
  set(questionValueState, conversation.draft);
  set(conversationIdState, conversation.id);
  set(currentInputState, conversation.input);
  set(messagesState, conversation.messages);
  set(waitingMessageState, conversation.waitingMessage);
});

/** The conversation that the last restart took away, for as long as the visitor can take it back. */
export const undoableConversationState = atom<null | PageConversation>(null);
