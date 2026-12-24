/** A link that shows the chat as the visitor saw it. In incognito mode, the chat stores nothing and takes no message. */
export function chatLink(frontUrl: string, parameter: 'conversationId' | 'userId', id: string): string {
  return `${frontUrl}?${parameter}=${id}&allConversations=true&incognito=true`;
}
