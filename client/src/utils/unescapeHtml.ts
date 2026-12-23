const CHARACTERS: Record<string, string> = { '&#39;': "'", '&amp;': '&', '&gt;': '>', '&lt;': '<', '&quot;': '"' };

/**
 * Gives back the characters that the server escapes in the text of the LLM, and once escaped in the messages of the
 * visitors. Markdown would decode them by itself, but not in its code, nor where they are signs: `&gt;` starts no quote.
 */
export const unescapeHtml = (text: string): string =>
  text.replaceAll(/&(?:#39|amp|gt|lt|quot);/g, (escaped) => CHARACTERS[escaped] ?? escaped);
