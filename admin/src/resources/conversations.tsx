import { formatValue } from 'src/utils/format';

import type { ResourceDescriptor } from './types.ts';

import ChatLink from './chatLink.tsx';
import MessagesList from './messagesList.tsx';
import {
  cellText,
  COMMON_FILTER_LABELS,
  countOf,
  referenceCell,
  referenceLink,
  TIMESTAMP_COLUMNS,
  timestampFields,
} from './render.tsx';

/** Created by the chat: read and removed only, a removal removes the messages too. */
const conversations: ResourceDescriptor<'conversations'> = {
  canRemove: true,
  columns: [
    { header: 'User', render: (conversation) => referenceCell('users', conversation.user), sortBy: 'user' },
    { header: 'Language', render: (conversation) => formatValue(conversation.language), sortBy: 'language' },
    { header: 'Origin', render: (conversation) => cellText(conversation.origin), sortBy: 'origin' },
    { header: 'Country', render: (conversation) => formatValue(conversation.ip?.country), sortBy: 'ip.country' },
    { header: 'Messages', numeric: true, render: (conversation) => countOf(conversation.messages) },
    ...TIMESTAMP_COLUMNS,
  ],
  filterLabels: {
    ...COMMON_FILTER_LABELS,
    'ip.country': 'Country',
    language: 'Language',
    origin: 'Origin',
    user: 'User ID',
  },
  group: 'data',
  label: 'Conversations',
  name: 'conversations',
  removeNote: "Each conversation's messages are deleted too.",
  sections: [
    {
      fields: [
        { label: 'User', render: (conversation) => referenceLink('users', conversation.user), span: 6 },
        {
          label: 'Chat of the user',
          render: (conversation) => <ChatLink id={conversation.user} queryKey="userId" />,
          span: 6,
        },
        ...timestampFields(6),
      ],
    },
    {
      fields: [
        { label: 'Language', render: (conversation) => formatValue(conversation.language) },
        { label: 'Origin', render: (conversation) => formatValue(conversation.origin) },
        { label: 'User agent', render: (conversation) => formatValue(conversation.userAgent) },
      ],
    },
    {
      fields: [
        { label: 'IP address', render: (conversation) => formatValue(conversation.ip?.address), span: 3 },
        { label: 'Country', render: (conversation) => formatValue(conversation.ip?.country), span: 3 },
        { label: 'Region', render: (conversation) => formatValue(conversation.ip?.region), span: 3 },
        { label: 'City', render: (conversation) => formatValue(conversation.ip?.city), span: 3 },
      ],
      title: 'IP',
    },
    {
      fields: [
        {
          label: 'Messages',
          render: (conversation) => <MessagesList messages={conversation.messages} />,
          span: 12,
        },
      ],
    },
  ],
  singular: 'Conversation',
};

export default conversations;
