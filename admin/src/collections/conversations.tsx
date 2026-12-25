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
  { label: 'Message', value: (message) => <ReferenceCell id={message._id} resource="messages" /> },
  { label: 'Question ID', value: (message) => message.questionId },
  { label: 'Response ID', value: (message) => message.responseId },
];

/** Created by the chat. */
export const conversations: ResourceDescriptor<'conversations'> = {
  columns: [
    {
      label: 'User',
      sortBy: 'user',
      value: (conversation) => <ReferenceCell id={conversation.user} resource="users" />,
    },
    { label: 'Language', sortBy: 'language', value: (conversation) => conversation.language },
    { label: 'Origin', sortBy: 'origin', value: (conversation) => <TextCell value={conversation.origin} /> },
    { label: 'Country', sortBy: 'ip.country', value: (conversation) => conversation.ip?.country },
    { label: 'Messages', numeric: true, value: (conversation) => conversation.messages?.length },
    ...TIMESTAMP_COLUMNS,
  ],
  deletionNote: "Each conversation's messages are deleted too.",
  filterLabels: { 'ip.country': 'Country', language: 'Language', origin: 'Origin', user: 'User ID' },
  label: 'Conversations',
  name: 'conversations',
  sections: [
    {
      fields: [
        { label: 'User', span: 6, value: (conversation) => <ReferenceLink id={conversation.user} resource="users" /> },
        {
          label: 'Chat of the user',
          span: 6,
          value: (conversation) => <ChatLink id={conversation.user} parameter="userId" />,
        },
        ...TIMESTAMP_FIELDS,
      ],
    },
    {
      fields: [
        { label: 'Language', value: (conversation) => conversation.language },
        { label: 'Origin', value: (conversation) => conversation.origin },
        { label: 'User agent', value: (conversation) => conversation.userAgent },
      ],
    },
    {
      fields: [
        { label: 'IP address', span: 3, value: (conversation) => conversation.ip?.address },
        { label: 'Country', span: 3, value: (conversation) => conversation.ip?.country },
        { label: 'Region', span: 3, value: (conversation) => conversation.ip?.region },
        { label: 'City', span: 3, value: (conversation) => conversation.ip?.city },
      ],
      title: 'IP',
    },
    {
      fields: [
        {
          label: 'Messages',
          span: 12,
          value: ({ messages = [] }) => <DataTable columns={MESSAGE_COLUMNS} empty="No message." rows={messages} />,
        },
      ],
    },
  ],
  singular: 'Conversation',
};
