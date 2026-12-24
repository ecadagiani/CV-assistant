import type { ResourceDescriptor } from './types';

import ChatLink from './chatLink';
import ConversationList from './conversationList';
import { COMMON_FILTER_LABELS, countOf, referenceCell, TIMESTAMP_COLUMNS, timestampFields } from './render';

/** Created by the chat: read and removed only, a removal removes the conversations and their messages too. */
const users: ResourceDescriptor<'users'> = {
  canRemove: true,
  columns: [
    { header: 'ID', render: (user) => referenceCell('users', user._id), sortBy: '_id' },
    { header: 'Conversations', numeric: true, render: (user) => countOf(user.conversations) },
    ...TIMESTAMP_COLUMNS,
  ],
  filterLabels: COMMON_FILTER_LABELS,
  group: 'data',
  label: 'Users',
  name: 'users',
  removeNote: "Each user's conversations and their messages are deleted too.",
  sections: [
    {
      fields: [
        { label: 'Chat of the user', render: (user) => <ChatLink id={user._id} queryKey="userId" />, span: 12 },
        ...timestampFields(6),
      ],
    },
    {
      fields: [
        {
          label: 'Conversations',
          render: (user) => <ConversationList conversations={user.conversations} />,
          span: 12,
        },
      ],
    },
  ],
  singular: 'User',
};

export default users;
