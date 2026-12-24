import { useAtomValue, useSetAtom } from 'jotai';
import { flushSync } from 'react-dom';

import type { IntentLinkHandler } from 'src/ui/Markdown/intentLinkContext';

import { useConversationActions } from 'src/chat/connection/useConversationActions';
import { useChatInputFocus } from 'src/chat/inputFocus';
import { INPUT_TYPE } from 'src/constants';
import { isSendingBlockedState } from 'src/store/answer';
import { chooseInputState, questionValueState } from 'src/store/input';
import { isReadOnlyState } from 'src/store/urlFlags';

/**
 * Sends the text of an intent link, or puts it in the field for the visitor to send. It also goes to the field while an
 * answer is awaited, as the chat sends one question at a time. Null when nothing can be sent: the links are plain text.
 */
export function useIntentLink(): IntentLinkHandler | null {
  const chooseInput = useSetAtom(chooseInputState);
  const setQuestion = useSetAtom(questionValueState);
  const focusChatInput = useChatInputFocus();
  const { sendDefaultMessage } = useConversationActions();
  const isSendingBlocked = useAtomValue(isSendingBlockedState);
  const isReadOnly = useAtomValue(isReadOnlyState);

  if (isReadOnly) return null;

  return ({ autoSend, input, payload }) => {
    if (autoSend && !isSendingBlocked) {
      chooseInput(INPUT_TYPE.DEFAULT);
      sendDefaultMessage({ payload, text: input });
      setQuestion({ value: '' });
      return;
    }
    // the field takes the place of the contact form first: the focus would leave the page with the form
    flushSync(() => {
      chooseInput(INPUT_TYPE.DEFAULT);
      setQuestion({ payload, value: input });
    });
    focusChatInput();
  };
}
