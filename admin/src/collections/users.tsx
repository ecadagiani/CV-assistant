import type { AdminUserShow } from '@cv-assistant/contract/admin.ts';
import type { Column } from 'src/ui/DataTable/types';

import DataTable from 'src/ui/DataTable';

import type { CollectionDescriptor } from './descriptor';

import { ROW_NUMBER, TIMESTAMP_COLUMNS, TIMESTAMP_FIELDS } from './shared';
import ChatLink from './views/ChatLink';
import ReferenceCell from './views/ReferenceCell';

type ConversationRow = NonNullable<AdminUserShow['conversations']>[number];

const CONVERSATION_COLUMNS: Column<ConversationRow>[] = [
  ROW_NUMBER,
  {
    label: 'Conversation',
    value: (conversation) => <ReferenceCell collection="conversations" id={conversation._id} />,
  },
  { label: 'Messages', numeric: true, value: (conversation) => conversation.messages?.length },
  ...TIMESTAMP_COLUMNS,
];

/** Created by the chat. */
export const users: CollectionDescriptor<'users'> = {
  columns: [
    { label: 'ID', sortBy: '_id', value: (user) => <ReferenceCell collection="users" id={user._id} /> },
    { label: 'Conversations', numeric: true, value: (user) => user.conversations?.length },
    ...TIMESTAMP_COLUMNS,
  ],
  deletionNote: "Each user's conversations and their messages are deleted too.",
  label: 'Users',
  name: 'users',
  sections: [
    {
      fields: [
        { label: 'Chat of the user', span: 12, value: (user) => <ChatLink id={user._id} parameter="userId" /> },
        ...TIMESTAMP_FIELDS,
      ],
    },
    {
      fields: [
        {
          label: 'Conversations',
          span: 12,
          value: ({ conversations = [] }) => (
            <DataTable columns={CONVERSATION_COLUMNS} empty="No conversation." rows={conversations} />
          ),
        },
      ],
    },
  ],
  singular: 'User',
};
