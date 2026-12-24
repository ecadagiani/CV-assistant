import { useAtomValue } from 'jotai';
import { useEffect, useEffectEvent, useRef } from 'react';

import { useChatScroll } from 'src/chat/scroll/scroll';
import { isContactFormOpenState } from 'src/store/contact';
import { isReadOnlyState } from 'src/store/urlFlags';

import ContactForm from './ContactForm';
import MessageForm from './MessageForm';
import ReadOnlyBar from './ReadOnlyBar';

/** The form that the server asks for, unless the conversation is only read. */
function Composer() {
  const isContactFormOpen = useAtomValue(isContactFormOpenState);
  const isIncognito = useAtomValue(isReadOnlyState);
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

export default Composer;
