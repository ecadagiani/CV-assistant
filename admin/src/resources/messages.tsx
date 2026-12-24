import LongText from 'src/ui/LongText';
import TextCell from 'src/ui/TextCell';
import { formatDate } from 'src/utils/format';

import type { ResourceDescriptor } from './descriptor';

import { TIMESTAMP_COLUMNS, TIMESTAMP_FIELDS } from './shared';
import ChatLink from './views/ChatLink';
import ReferenceCell from './views/ReferenceCell';
import ReferenceLink from './views/ReferenceLink';
import ReferenceLinks from './views/ReferenceLinks';

/** Created by the chat: what the visitor sent, how the NLU and the LLM read it, and the answer. */
export const messages: ResourceDescriptor<'messages'> = {
  columns: [
    {
      label: 'Conversation',
      sortBy: 'conversation',
      value: (message) => <ReferenceCell id={message.conversation} resource="conversations" />,
    },
    {
      label: 'User message',
      sortBy: 'userMessage.content.text',
      value: (message) => <TextCell value={message.userMessage?.content?.text} />,
    },
    {
      label: 'Payload',
      sortBy: 'userMessage.content.payload',
      value: (message) => message.userMessage?.content?.payload,
    },
    {
      label: 'Intent',
      sortBy: 'intent.displayName',
      value: (message) => <TextCell value={message.intent?.displayName} />,
    },
    { label: 'Question ID', sortBy: 'questionId', value: (message) => message.questionId },
    { label: 'Response ID', sortBy: 'responseId', value: (message) => message.responseId },
    ...TIMESTAMP_COLUMNS,
  ],
  filterLabels: {
    conversation: 'Conversation ID',
    detectedLanguage: 'Detected language',
    'input.type': 'Input type',
    'intent.displayName': 'Intent',
    isContact: 'Is contact',
    isDifferentLanguage: 'Different language',
    isError: 'Is error',
    isFallback: 'Is fallback (LLM quota spent)',
    isFreeText: 'Is free text',
    isInitiate: 'Initiate',
    isLongTimeNoSee: 'Long time no see',
    isNewConversation: 'New conversation',
    isNewUser: 'New user',
    isSupportedLanguage: 'Supported language',
    language: 'Language',
    llm: 'LLM',
    model: 'Model',
    questionId: 'Question ID',
    responseId: 'Response ID',
    semanticCache: 'Semantic cache ID',
    'userMessage.content.payload': 'Payload',
    'userMessage.language': 'User message language',
    'userMessage.type': 'User message type',
  },
  label: 'Messages',
  name: 'messages',
  sections: [
    {
      fields: [
        {
          label: 'Conversation',
          span: 6,
          value: (message) => <ReferenceLink id={message.conversation} resource="conversations" />,
        },
        {
          label: 'Chat of the conversation',
          span: 6,
          value: (message) => <ChatLink id={message.conversation} parameter="conversationId" />,
        },
        ...TIMESTAMP_FIELDS,
        { label: 'Question ID', span: 6, value: (message) => message.questionId },
        { label: 'Response ID', span: 6, value: (message) => message.responseId },
        { label: 'Received at', span: 6, value: (message) => formatDate(message.receivedAt) },
        { label: 'Replied at', span: 6, value: (message) => formatDate(message.repliedAt) },
      ],
    },
    {
      fields: [
        { label: 'Type', span: 6, value: (message) => message.userMessage?.type },
        { label: 'Language', span: 6, value: (message) => message.userMessage?.language },
        { label: 'Payload', span: 6, value: (message) => message.userMessage?.content?.payload },
        { label: 'Text', span: 6, value: (message) => message.userMessage?.content?.text },
        { label: 'Content', span: 12, value: (message) => message.userMessage?.content },
      ],
      title: 'User message',
    },
    {
      fields: [
        { label: 'Intent', span: 6, value: (message) => message.intent?.displayName },
        { label: 'Fallback', span: 3, value: (message) => message.intent?.isFallback },
        { label: 'Parameters', span: 12, value: (message) => message.parameters },
      ],
      title: 'NLU',
    },
    {
      fields: [
        {
          label: 'Semantic cache',
          span: 6,
          value: (message) => <ReferenceLink id={message.semanticCache} resource="semantic-caches" />,
        },
        { label: 'Semantic cache created', span: 3, value: (message) => message.semanticCacheCreated },
        { label: 'Generated', span: 3, value: (message) => message.generated },
        { label: 'Model', span: 3, value: (message) => message.model },
        { label: 'Model size', span: 3, value: (message) => message.modelSize },
        { label: 'Completion tokens', span: 3, value: (message) => message.tokens?.completion },
        { label: 'Embedding tokens', span: 3, value: (message) => message.tokens?.embedding },
        {
          label: 'Knowledges',
          span: 12,
          value: (message) => <ReferenceLinks ids={message.knowledges} resource="knowledges" />,
        },
        { label: 'Tool calls', span: 12, value: (message) => message.toolCalls },
      ],
      title: 'LLM',
    },
    {
      fields: [
        { label: 'Language', span: 3, value: (message) => message.language },
        { label: 'Detected language', span: 3, value: (message) => message.detectedLanguage },
        { label: 'Different language', span: 3, value: (message) => message.isDifferentLanguage },
        { label: 'Supported language', span: 3, value: (message) => message.isSupportedLanguage },
      ],
      title: 'Language',
    },
    {
      fields: [
        { label: 'Initiate', span: 3, value: (message) => message.isInitiate },
        { label: 'New user', span: 3, value: (message) => message.isNewUser },
        { label: 'New conversation', span: 3, value: (message) => message.isNewConversation },
        { label: 'Long time no see', span: 3, value: (message) => message.isLongTimeNoSee },
      ],
      title: 'Init booleans',
    },
    {
      fields: [
        { label: 'Name', value: (message) => message.error?.name },
        { label: 'Message', span: 8, value: (message) => message.error?.message },
        { label: 'Stack', span: 12, value: (message) => <LongText monospace text={message.error?.stack} /> },
      ],
      title: 'Error',
    },
    {
      fields: [
        { label: 'Responses', span: 12, value: (message) => message.responses },
        { label: 'Buttons', span: 12, value: (message) => message.buttons },
        { label: 'Input type', value: (message) => message.input?.type },
        { label: 'Input data', span: 8, value: (message) => message.input?.data },
      ],
      title: 'Response',
    },
  ],
  singular: 'Message',
};
