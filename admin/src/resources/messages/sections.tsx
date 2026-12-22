import type { AdminMessage } from '@cv-assistant/contract/admin.ts';

import BooleanBadge from 'src/components/BooleanBadge';
import { formatDate, formatValue } from 'src/utils/format';

import type { ResourceDescriptor } from '../types.ts';

import ChatLink from '../chatLink.tsx';
import { jsonValue, longText, referenceLink, referenceLinks, timestampFields } from '../render.tsx';

type Sections = ResourceDescriptor<'messages'>['sections'];

/** A yes-or-no field of a message, a quarter of the line wide. */
const flag = (label: string, read: (message: AdminMessage) => boolean | null | undefined) => ({
  label,
  render: (message: AdminMessage) => <BooleanBadge value={read(message)} />,
  span: 3,
});

/** The page of a message: what the visitor sent, how the NLU and the LLM answered, and the answer itself. */
export const MESSAGE_SECTIONS: Sections = [
  {
    fields: [
      { label: 'Conversation', render: (message) => referenceLink('conversations', message.conversation), span: 6 },
      {
        label: 'Chat of the conversation',
        render: (message) => <ChatLink id={message.conversation} queryKey="conversationId" />,
        span: 6,
      },
      ...timestampFields(6),
      { label: 'Question ID', render: (message) => formatValue(message.questionId), span: 6 },
      { label: 'Response ID', render: (message) => formatValue(message.responseId), span: 6 },
      { label: 'Received at', render: (message) => formatDate(message.receivedAt), span: 6 },
      { label: 'Replied at', render: (message) => formatDate(message.repliedAt), span: 6 },
    ],
  },
  {
    fields: [
      { label: 'Type', render: (message) => formatValue(message.userMessage?.type), span: 6 },
      { label: 'Language', render: (message) => formatValue(message.userMessage?.language), span: 6 },
      { label: 'Payload', render: (message) => formatValue(message.userMessage?.content?.payload), span: 6 },
      { label: 'Text', render: (message) => formatValue(message.userMessage?.content?.text), span: 6 },
      { label: 'Content', render: (message) => jsonValue(message.userMessage?.content), span: 12 },
    ],
    title: 'User message',
  },
  {
    fields: [
      { label: 'Intent', render: (message) => formatValue(message.intent?.displayName), span: 6 },
      flag('Fallback', (message) => message.intent?.isFallback),
      { label: 'Parameters', render: (message) => jsonValue(message.parameters), span: 12 },
    ],
    title: 'NLU',
  },
  {
    fields: [
      {
        label: 'Semantic cache',
        render: (message) => referenceLink('semantic-caches', message.semanticCache),
        span: 6,
      },
      flag('Semantic cache created', (message) => message.semanticCacheCreated),
      flag('Generated', (message) => message.generated),
      { label: 'Model', render: (message) => formatValue(message.model), span: 3 },
      { label: 'Model size', render: (message) => formatValue(message.modelSize), span: 3 },
      { label: 'Completion tokens', render: (message) => formatValue(message.tokens?.completion), span: 3 },
      { label: 'Embedding tokens', render: (message) => formatValue(message.tokens?.embedding), span: 3 },
      { label: 'Knowledges', render: (message) => referenceLinks('knowledges', message.knowledges), span: 12 },
      { label: 'Tool calls', render: (message) => jsonValue(message.toolCalls), span: 12 },
    ],
    title: 'LLM',
  },
  {
    fields: [
      { label: 'Language', render: (message) => formatValue(message.language), span: 3 },
      { label: 'Detected language', render: (message) => formatValue(message.detectedLanguage), span: 3 },
      flag('Different language', (message) => message.isDifferentLanguage),
      flag('Supported language', (message) => message.isSupportedLanguage),
    ],
    title: 'Language',
  },
  {
    fields: [
      flag('Initiate', (message) => message.isInitiate),
      flag('New user', (message) => message.isNewUser),
      flag('New conversation', (message) => message.isNewConversation),
      flag('Long time no see', (message) => message.isLongTimeNoSee),
    ],
    title: 'Init booleans',
  },
  {
    fields: [
      { label: 'Name', render: (message) => formatValue(message.error?.name) },
      { label: 'Message', render: (message) => formatValue(message.error?.message), span: 8 },
      { label: 'Stack', render: (message) => longText(message.error?.stack, { monospace: true }), span: 12 },
    ],
    title: 'Error',
  },
  {
    fields: [
      { label: 'Responses', render: (message) => jsonValue(message.responses), span: 12 },
      { label: 'Buttons', render: (message) => jsonValue(message.buttons), span: 12 },
      { label: 'Input type', render: (message) => formatValue(message.input?.type) },
      { label: 'Input data', render: (message) => jsonValue(message.input?.data), span: 8 },
    ],
    title: 'Response',
  },
];
