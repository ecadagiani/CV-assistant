import type { AdminUserShow } from 'contract/admin';
import type { Column } from 'src/components/DataTable';

import DataTable from 'src/components/DataTable';
import { formatDate } from 'src/utils/format';

import { countOf, referenceLink } from './render.tsx';

type Conversation = { position: number } & NonNullable<AdminUserShow['conversations']>[number];

const CONVERSATION_COLUMNS: Column<Conversation>[] = [
  { header: '#', numeric: true, render: (conversation) => conversation.position },
  { header: 'Conversation', render: (conversation) => referenceLink('conversations', conversation._id) },
  { header: 'Messages', numeric: true, render: (conversation) => countOf(conversation.messages) },
  { header: 'Created at', render: (conversation) => formatDate(conversation.createdAt) },
  { header: 'Updated at', render: (conversation) => formatDate(conversation.updatedAt) },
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
