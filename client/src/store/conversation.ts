/** The conversation on the page as one value, for what replaces it as a whole: a restart, and its undo. */
import type { Getter } from 'jotai';

import { atom } from 'jotai';

import { DEFAULT_INPUT } from 'src/constants';

import { answerState } from './answer';
import { conversationIdState } from './identity';
import { contactInputValueState, currentInputState, EMPTY_CONTACT, questionValueState } from './input';
import { messagesState, waitingMessageState } from './messages';
import { suggestedRepliesState } from './suggestedReplies';

const readConversation = (get: Getter) => ({
  answer: get(answerState),
  buttons: get(suggestedRepliesState),
  contactFields: get(contactInputValueState),
  draft: get(questionValueState),
  id: get(conversationIdState),
  input: get(currentInputState),
  messages: get(messagesState),
  waitingMessage: get(waitingMessageState),
});

type PageConversation = ReturnType<typeof readConversation>;

export const EMPTY_CONVERSATION: PageConversation = {
  answer: 'none',
  buttons: [],
  contactFields: EMPTY_CONTACT,
  draft: { value: '' },
  id: null,
  input: DEFAULT_INPUT,
  messages: [],
  waitingMessage: null,
};

export const conversationState = atom(readConversation, (_get, set, conversation: PageConversation) => {
  set(answerState, conversation.answer);
  set(suggestedRepliesState, conversation.buttons);
  set(contactInputValueState, conversation.contactFields);
  set(questionValueState, conversation.draft);
  set(conversationIdState, conversation.id);
  set(currentInputState, conversation.input);
  set(messagesState, conversation.messages);
  set(waitingMessageState, conversation.waitingMessage);
});

/** The conversation that the last restart cleared, as long as the visitor can undo it. */
export const undoableConversationState = atom<null | PageConversation>(null);
