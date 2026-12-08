import { ComponentLoader } from 'adminjs';

export const componentLoader = new ComponentLoader();

export const Components = {
  ChatLink: componentLoader.add('ChatLink', './components/ChatLink'),
  ConversationList: componentLoader.add('ConversationList', './resourceUser/ConversationList'),
  Dashboard: componentLoader.add('Dashboard', './components/dashboard/Dashboard'),
  JsonDocument: componentLoader.add('JsonDocument', './components/JsonDocument'),
  JsonProperties: componentLoader.add('JsonProperties', './components/JsonProperties'),
  MessagesList: componentLoader.add('MessagesList', './resourceConversation/MessagesList'),
  MixedPropertiesEdit: componentLoader.add('MixedPropertiesEdit', './components/MixedPropertiesEdit'),
  SemanticCacheListResponseExample: componentLoader.add(
    'SemanticCacheListResponseExample',
    './resourceSemanticCache/SemanticCacheListResponseExample',
  ),
  SemanticCacheNearest: componentLoader.add('SemanticCacheNearest', './resourceSemanticCache/SemanticCacheNearest'),
};
