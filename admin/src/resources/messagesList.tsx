import type { AdminConversationShow } from '@cv-assistant/contract/admin.ts';
import type { Column } from 'src/components/DataTable';

import DataTable from 'src/components/DataTable';
import { formatValue } from 'src/utils/format';

import { referenceCell } from './render.tsx';

type Message = { position: number } & NonNullable<AdminConversationShow['messages']>[number];

const MESSAGE_COLUMNS: Column<Message>[] = [
  { header: '#', numeric: true, render: (message) => message.position },
  { header: 'Message', render: (message) => referenceCell('messages', message._id) },
  { header: 'Question ID', render: (message) => formatValue(message.questionId) },
  { header: 'Response ID', render: (message) => formatValue(message.responseId) },
];

/** The messages of a conversation, in the order they were sent. */
function MessagesList({ messages = [] }: { messages: AdminConversationShow['messages'] }) {
  return (
    <DataTable
      columns={MESSAGE_COLUMNS}
      empty="No message."
      getRowId={(message) => message._id}
      rows={messages.map((message, index) => ({ ...message, position: index + 1 }))}
    />
  );
}

export default MessagesList;
