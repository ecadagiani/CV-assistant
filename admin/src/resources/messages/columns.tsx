import type { AdminMessage } from 'contract/admin';
import type { Column } from 'src/components/DataTable';

import { formatValue } from 'src/utils/format';

import { cellText, referenceLink, TIMESTAMP_COLUMNS } from '../render.tsx';

/** The columns of the list of messages: what the visitor sent, and how the chat understood it. */
export const MESSAGE_COLUMNS: Column<AdminMessage>[] = [
  {
    header: 'Conversation',
    render: (message) => referenceLink('conversations', message.conversation),
    sortBy: 'conversation',
  },
  {
    header: 'User message',
    render: (message) => cellText(message.userMessage?.content?.text),
    sortBy: 'userMessage.content.text',
  },
  {
    header: 'Payload',
    render: (message) => formatValue(message.userMessage?.content?.payload),
    sortBy: 'userMessage.content.payload',
  },
  { header: 'Intent', render: (message) => formatValue(message.intent?.displayName), sortBy: 'intent.displayName' },
  { header: 'Question ID', render: (message) => formatValue(message.questionId), sortBy: 'questionId' },
  { header: 'Response ID', render: (message) => formatValue(message.responseId), sortBy: 'responseId' },
  ...TIMESTAMP_COLUMNS,
];
