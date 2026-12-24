import type { AdminUserShow } from '@cv-assistant/contract/admin.ts';
import type { Column } from 'src/ui/DataTable/types';

import DataTable from 'src/ui/DataTable';

import type { ResourceDescriptor } from './descriptor';

import { ROW_NUMBER, TIMESTAMP_COLUMNS, TIMESTAMP_FIELDS } from './shared';
import ChatLink from './views/ChatLink';
import ReferenceCell from './views/ReferenceCell';

type ConversationRow = NonNullable<AdminUserShow['conversations']>[number];

const CONVERSATION_COLUMNS: Column<ConversationRow>[] = [
  ROW_NUMBER,
  { label: 'Conversation', show: (conversation) => <ReferenceCell id={conversation._id} resource="conversations" /> },
  { label: 'Messages', numeric: true, show: (conversation) => conversation.messages?.length },
  ...TIMESTAMP_COLUMNS,
];

/** Created by the chat. */
export const users: ResourceDescriptor<'users'> = {
  canDelete: true,
  columns: [
    { label: 'ID', show: (user) => <ReferenceCell id={user._id} resource="users" />, sortBy: '_id' },
    { label: 'Conversations', numeric: true, show: (user) => user.conversations?.length },
    ...TIMESTAMP_COLUMNS,
  ],
  deletionNote: "Each user's conversations and their messages are deleted too.",
  label: 'Users',
  name: 'users',
  sections: [
    {
      fields: [
        { label: 'Chat of the user', show: (user) => <ChatLink id={user._id} parameter="userId" />, span: 12 },
        ...TIMESTAMP_FIELDS,
      ],
    },
    {
      fields: [
        {
          label: 'Conversations',
          show: ({ conversations = [] }) => (
            <DataTable columns={CONVERSATION_COLUMNS} empty="No conversation." rows={conversations} />
          ),
          span: 12,
        },
      ],
    },
  ],
  singular: 'User',
};
