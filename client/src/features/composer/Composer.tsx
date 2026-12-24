import { useAtomValue } from 'jotai';
import { useEffect, useEffectEvent, useRef } from 'react';

import { useChatScroll } from 'src/chat/scroll/scroll';
import ContactForm from 'src/features/composer/ContactForm';
import MessageForm from 'src/features/composer/MessageForm';
import ReadOnlyBar from 'src/features/composer/ReadOnlyBar';
import { incognitoState } from 'src/store/chat';
import { isContactFormOpenState } from 'src/store/contact';

/** The form that the server asks for, unless the conversation is only read. */
function ChatForm() {
  const isContactFormOpen = useAtomValue(isContactFormOpenState);
  const isIncognito = useAtomValue(incognitoState);
  const wasContactFormOpen = useRef(isContactFormOpen);
  const showCurrentExchange = useEffectEvent(useChatScroll().showCurrentExchange);

  useEffect(
    function showAnswerAboveNewForm() {
      if (wasContactFormOpen.current === isContactFormOpen) return;
      wasContactFormOpen.current = isContactFormOpen;
      showCurrentExchange();
    },
    [isContactFormOpen],
  );

  if (isIncognito) return <ReadOnlyBar />;
  return isContactFormOpen ? <ContactForm /> : <MessageForm />;
}

export default ChatForm;
