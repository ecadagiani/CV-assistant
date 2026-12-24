import { useAtomValue, useSetAtom } from 'jotai';

import { useConversationActions } from 'src/chat/connection/useConversationActions';
import { useChatInputFocus } from 'src/chat/inputFocus';
import { INPUT_TYPE } from 'src/constants';
import { isSendingBlockedState } from 'src/store/answer';
import { chooseInputState, questionValueState } from 'src/store/input';
import { isReadOnlyState } from 'src/store/urlFlags';

/** The link that was clicked: the attributes of the `:intent-link[...]{...}` markdown directive. */
type IntentLink = {
  /** Whether the input is sent at once, rather than put in the chat input. */
  autoSend: boolean;
  input: string;
  payload?: string | undefined;
};

/**
 * Handles a click on an intent link: sends its input to the bot, or puts it in the chat input and focuses it. While the
 * chat waits, the input of every link goes there, for the visitor to send it next: a second message would take the place
 * of the first one, or be refused by the server.
 * In incognito mode the conversation is only read: no handler, so the links render as plain text rather than
 * open the default form or fill an input that cannot be sent.
 * @returns the handler of the clicks, or null in incognito mode
 */
export function useIntentLink(): ((link: IntentLink) => void) | null {
  const setInput = useSetAtom(questionValueState);
  const chooseInput = useSetAtom(chooseInputState);
  const focusChatInput = useChatInputFocus();
  const { sendDefaultMessage } = useConversationActions();
  const isChatWaiting = useAtomValue(isSendingBlockedState);
  const isIncognito = useAtomValue(isReadOnlyState);

  if (isIncognito) return null;

  return ({ autoSend, input, payload }: IntentLink) => {
    chooseInput(INPUT_TYPE.DEFAULT);
    if (autoSend && !isChatWaiting) {
      sendDefaultMessage({ payload, text: input });
      // as the form does with the text that it sends
      setInput({ payload: '', value: '' });
    } else {
      setInput({ payload, value: input });
      focusChatInput();
    }
  };
}
