import type { ResourceDescriptor } from '../types.ts';

import { COMMON_FILTER_LABELS } from '../render.tsx';
import { MESSAGE_COLUMNS } from './columns.tsx';
import { MESSAGE_SECTIONS } from './sections.tsx';

/** Created by the chat: read and removed only. */
const messages: ResourceDescriptor<'messages'> = {
  canRemove: true,
  columns: MESSAGE_COLUMNS,
  filterLabels: {
    ...COMMON_FILTER_LABELS,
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
  group: 'data',
  label: 'Messages',
  name: 'messages',
  sections: MESSAGE_SECTIONS,
  singular: 'Message',
};

export default messages;
