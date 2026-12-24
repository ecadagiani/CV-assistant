import type { VisitorMessage as StoredVisitorMessage } from 'src/store/exchanges';

import { USER_MESSAGE_TYPE } from 'src/constants';

import ConversationStart from './ConversationStart';
import Question from './Question';

type VisitorMessageProps = {
  hasStartLine: boolean;
  message: StoredVisitorMessage;
  titleId: string;
};

/** What the visitor did: open a conversation, or ask something in it. */
function VisitorMessage({ hasStartLine, message, titleId }: VisitorMessageProps) {
  if (message.content.type !== USER_MESSAGE_TYPE.INITIATE) return <Question message={message} titleId={titleId} />;
  if (hasStartLine) return <ConversationStart date={message.date} />;
  return null;
}

export default VisitorMessage;
