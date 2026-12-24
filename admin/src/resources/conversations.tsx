import type { AdminConversationShow } from '@cv-assistant/contract/admin.ts';
import type { Column } from 'src/ui/DataTable/types';

import DataTable from 'src/ui/DataTable';
import TextCell from 'src/ui/TextCell';

import type { ResourceDescriptor } from './descriptor';

import { ROW_NUMBER, TIMESTAMP_COLUMNS, TIMESTAMP_FIELDS } from './shared';
import ChatLink from './views/ChatLink';
import ReferenceCell from './views/ReferenceCell';
import ReferenceLink from './views/ReferenceLink';

type MessageRow = NonNullable<AdminConversationShow['messages']>[number];

const MESSAGE_COLUMNS: Column<MessageRow>[] = [
  ROW_NUMBER,
  { label: 'Message', show: (message) => <ReferenceCell id={message._id} resource="messages" /> },
  { label: 'Question ID', show: (message) => message.questionId },
  { label: 'Response ID', show: (message) => message.responseId },
];

/** Created by the chat. */
export const conversations: ResourceDescriptor<'conversations'> = {
  canDelete: true,
  columns: [
    {
      label: 'User',
      show: (conversation) => <ReferenceCell id={conversation.user} resource="users" />,
      sortBy: 'user',
    },
    { label: 'Language', show: (conversation) => conversation.language, sortBy: 'language' },
    { label: 'Origin', show: (conversation) => <TextCell value={conversation.origin} />, sortBy: 'origin' },
    { label: 'Country', show: (conversation) => conversation.ip?.country, sortBy: 'ip.country' },
    { label: 'Messages', numeric: true, show: (conversation) => conversation.messages?.length },
    ...TIMESTAMP_COLUMNS,
  ],
  deletionNote: "Each conversation's messages are deleted too.",
  filterLabels: { 'ip.country': 'Country', language: 'Language', origin: 'Origin', user: 'User ID' },
  label: 'Conversations',
  name: 'conversations',
  sections: [
    {
      fields: [
        { label: 'User', show: (conversation) => <ReferenceLink id={conversation.user} resource="users" />, span: 6 },
        {
          label: 'Chat of the user',
          show: (conversation) => <ChatLink id={conversation.user} parameter="userId" />,
          span: 6,
        },
        ...TIMESTAMP_FIELDS,
      ],
    },
    {
      fields: [
        { label: 'Language', show: (conversation) => conversation.language },
        { label: 'Origin', show: (conversation) => conversation.origin },
        { label: 'User agent', show: (conversation) => conversation.userAgent },
      ],
    },
    {
      fields: [
        { label: 'IP address', show: (conversation) => conversation.ip?.address, span: 3 },
        { label: 'Country', show: (conversation) => conversation.ip?.country, span: 3 },
        { label: 'Region', show: (conversation) => conversation.ip?.region, span: 3 },
        { label: 'City', show: (conversation) => conversation.ip?.city, span: 3 },
      ],
      title: 'IP',
    },
    {
      fields: [
        {
          label: 'Messages',
          show: ({ messages = [] }) => <DataTable columns={MESSAGE_COLUMNS} empty="No message." rows={messages} />,
          span: 12,
        },
      ],
    },
  ],
  singular: 'Conversation',
};
