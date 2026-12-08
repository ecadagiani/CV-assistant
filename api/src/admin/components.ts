import { ComponentLoader } from 'adminjs';

export const componentLoader = new ComponentLoader();

export const Components = {
  ChatLink: componentLoader.add('ChatLink', './components/ChatLink'),
  ConversationList: componentLoader.add('ConversationList', './components/user/ConversationList'),
  Dashboard: componentLoader.add('Dashboard', './components/dashboard/Dashboard'),
  JsonDocument: componentLoader.add('JsonDocument', './components/JsonDocument'),
  JsonProperties: componentLoader.add('JsonProperties', './components/JsonProperties'),
  MessagesList: componentLoader.add('MessagesList', './components/conversation/MessagesList'),
  MixedPropertiesEdit: componentLoader.add('MixedPropertiesEdit', './components/MixedPropertiesEdit'),
  SemanticCacheListResponseExample: componentLoader.add(
    'SemanticCacheListResponseExample',
    './components/semanticCache/SemanticCacheListResponseExample',
  ),
  SemanticCacheNearest: componentLoader.add('SemanticCacheNearest', './components/semanticCache/SemanticCacheNearest'),
};
