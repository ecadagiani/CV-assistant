import type { AdminUserShow } from '@cv-assistant/contract/admin.ts';
import type { Column } from 'src/components/DataTable';

import DataTable from 'src/components/DataTable';

import { countOf, dateCell, referenceCell } from './render.tsx';

type Conversation = { position: number } & NonNullable<AdminUserShow['conversations']>[number];

const CONVERSATION_COLUMNS: Column<Conversation>[] = [
  { header: '#', numeric: true, render: (conversation) => conversation.position },
  { header: 'Conversation', render: (conversation) => referenceCell('conversations', conversation._id) },
  { header: 'Messages', numeric: true, render: (conversation) => countOf(conversation.messages) },
  { header: 'Created at', render: (conversation) => dateCell(conversation.createdAt) },
  { header: 'Updated at', render: (conversation) => dateCell(conversation.updatedAt) },
];

/** The conversations of a user, oldest first, each with its message count. */
function ConversationList({ conversations = [] }: { conversations: AdminUserShow['conversations'] }) {
  return (
    <DataTable
      columns={CONVERSATION_COLUMNS}
      empty="No conversation."
      getRowId={(conversation) => conversation._id}
      rows={conversations.map((conversation, index) => ({ ...conversation, position: index + 1 }))}
    />
  );
}

export default ConversationList;
