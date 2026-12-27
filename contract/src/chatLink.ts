/**
 * A link that shows every conversation of a user, as they saw it. In incognito mode, the page sends no message, and the
 * browser saves nothing. The secret comes after the `#`, which a browser never sends: no server writes it in its logs.
 */
export function chatLink(frontUrl: string, userSecret: string): string {
  return `${frontUrl}?allConversations=true&incognito=true#userSecret=${userSecret}`;
}
