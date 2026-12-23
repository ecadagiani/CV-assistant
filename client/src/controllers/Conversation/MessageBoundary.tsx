import type { ReactNode } from 'react';

import type { ShownMessage } from 'src/store/messages';

import AnswerError from 'src/components/AnswerError';
import ErrorBoundary from 'src/components/ErrorBoundary';

/**
 * Holds one message: the others stay when it fails. Each chunk makes a new message object, so the message is tried
 * again. The last chunk repeats the text, and it counts: the complete message changes nothing when it equals the one
 * shown (addMessageState).
 */
function MessageBoundary({ children, message }: { children: ReactNode; message: ShownMessage }) {
  return (
    <ErrorBoundary fallback={<AnswerError />} resetKey={message}>
      {children}
    </ErrorBoundary>
  );
}

export default MessageBoundary;
