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
  canDelete: true,
  columns: [
    {
      label: 'Conversation',
      show: (message) => <ReferenceCell id={message.conversation} resource="conversations" />,
      sortBy: 'conversation',
    },
    {
      label: 'User message',
      show: (message) => <TextCell value={message.userMessage?.content?.text} />,
      sortBy: 'userMessage.content.text',
    },
    {
      label: 'Payload',
      show: (message) => message.userMessage?.content?.payload,
      sortBy: 'userMessage.content.payload',
    },
    {
      label: 'Intent',
      show: (message) => <TextCell value={message.intent?.displayName} />,
      sortBy: 'intent.displayName',
    },
    { label: 'Question ID', show: (message) => message.questionId, sortBy: 'questionId' },
    { label: 'Response ID', show: (message) => message.responseId, sortBy: 'responseId' },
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
          show: (message) => <ReferenceLink id={message.conversation} resource="conversations" />,
          span: 6,
        },
        {
          label: 'Chat of the conversation',
          show: (message) => <ChatLink id={message.conversation} parameter="conversationId" />,
          span: 6,
        },
        ...TIMESTAMP_FIELDS,
        { label: 'Question ID', show: (message) => message.questionId, span: 6 },
        { label: 'Response ID', show: (message) => message.responseId, span: 6 },
        { label: 'Received at', show: (message) => formatDate(message.receivedAt), span: 6 },
        { label: 'Replied at', show: (message) => formatDate(message.repliedAt), span: 6 },
      ],
    },
    {
      fields: [
        { label: 'Type', show: (message) => message.userMessage?.type, span: 6 },
        { label: 'Language', show: (message) => message.userMessage?.language, span: 6 },
        { label: 'Payload', show: (message) => message.userMessage?.content?.payload, span: 6 },
        { label: 'Text', show: (message) => message.userMessage?.content?.text, span: 6 },
        { label: 'Content', show: (message) => message.userMessage?.content, span: 12 },
      ],
      title: 'User message',
    },
    {
      fields: [
        { label: 'Intent', show: (message) => message.intent?.displayName, span: 6 },
        { label: 'Fallback', show: (message) => message.intent?.isFallback, span: 3 },
        { label: 'Parameters', show: (message) => message.parameters, span: 12 },
      ],
      title: 'NLU',
    },
    {
      fields: [
        {
          label: 'Semantic cache',
          show: (message) => <ReferenceLink id={message.semanticCache} resource="semantic-caches" />,
          span: 6,
        },
        { label: 'Semantic cache created', show: (message) => message.semanticCacheCreated, span: 3 },
        { label: 'Generated', show: (message) => message.generated, span: 3 },
        { label: 'Model', show: (message) => message.model, span: 3 },
        { label: 'Model size', show: (message) => message.modelSize, span: 3 },
        { label: 'Completion tokens', show: (message) => message.tokens?.completion, span: 3 },
        { label: 'Embedding tokens', show: (message) => message.tokens?.embedding, span: 3 },
        {
          label: 'Knowledges',
          show: (message) => <ReferenceLinks ids={message.knowledges} resource="knowledges" />,
          span: 12,
        },
        { label: 'Tool calls', show: (message) => message.toolCalls, span: 12 },
      ],
      title: 'LLM',
    },
    {
      fields: [
        { label: 'Language', show: (message) => message.language, span: 3 },
        { label: 'Detected language', show: (message) => message.detectedLanguage, span: 3 },
        { label: 'Different language', show: (message) => message.isDifferentLanguage, span: 3 },
        { label: 'Supported language', show: (message) => message.isSupportedLanguage, span: 3 },
      ],
      title: 'Language',
    },
    {
      fields: [
        { label: 'Initiate', show: (message) => message.isInitiate, span: 3 },
        { label: 'New user', show: (message) => message.isNewUser, span: 3 },
        { label: 'New conversation', show: (message) => message.isNewConversation, span: 3 },
        { label: 'Long time no see', show: (message) => message.isLongTimeNoSee, span: 3 },
      ],
      title: 'Init booleans',
    },
    {
      fields: [
        { label: 'Name', show: (message) => message.error?.name },
        { label: 'Message', show: (message) => message.error?.message, span: 8 },
        { label: 'Stack', show: (message) => <LongText monospace text={message.error?.stack} />, span: 12 },
      ],
      title: 'Error',
    },
    {
      fields: [
        { label: 'Responses', show: (message) => message.responses, span: 12 },
        { label: 'Buttons', show: (message) => message.buttons, span: 12 },
        { label: 'Input type', show: (message) => message.input?.type },
        { label: 'Input data', show: (message) => message.input?.data, span: 8 },
      ],
      title: 'Response',
    },
  ],
  singular: 'Message',
};
