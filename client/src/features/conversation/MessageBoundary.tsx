import type { ReactNode } from 'react';

import type { ShownMessage } from 'src/store/messages';

import AnswerError from 'src/answers/AnswerError';
import ErrorBoundary from 'src/ui/ErrorBoundary';

/**
 * Keeps the other messages on the page when this one fails to render. It tries again at the next chunk of a streamed
 * text, which is a new message object.
 */
function MessageBoundary({ children, message }: { children: ReactNode; message: ShownMessage }) {
  return (
    <ErrorBoundary fallback={<AnswerError />} resetKey={message}>
      {children}
    </ErrorBoundary>
  );
}

export default MessageBoundary;
