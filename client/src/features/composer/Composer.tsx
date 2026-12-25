import { useAtomValue } from 'jotai';
import { useEffect } from 'react';

import { useChatScroll } from 'src/chat/scroll/chatScrollContext';
import { isContactFormOpenState } from 'src/store/contact';
import { isReadOnlyState } from 'src/store/urlFlags';

import ContactForm from './ContactForm';
import MessageForm from './MessageForm';
import ReadOnlyBar from './ReadOnlyBar';

/** The form that the server asks for, unless the conversation is read-only. */
function Composer() {
  const isContactFormOpen = useAtomValue(isContactFormOpenState);
  const isReadOnly = useAtomValue(isReadOnlyState);
  const { showCurrentExchange } = useChatScroll();

  useEffect(
    function showAnswerAboveForm() {
      showCurrentExchange();
    },
    // isContactFormOpen is not read: when one form replaces the other, the page goes back to the last exchange,
    // wherever the visitor is
    [isContactFormOpen, showCurrentExchange],
  );

  if (isReadOnly) return <ReadOnlyBar />;
  return isContactFormOpen ? <ContactForm /> : <MessageForm />;
}

export default Composer;
