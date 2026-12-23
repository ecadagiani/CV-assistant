const CHARACTERS: Record<string, string> = { '&#39;': "'", '&amp;': '&', '&gt;': '>', '&lt;': '<', '&quot;': '"' };

/**
 * Gives back the characters that the server used to escape in the messages of the visitors and in the answers of the
 * LLM: those stored then, in a conversation or in the cache, still come so. Markdown would decode them by itself, but not
 * in its code, nor where they are signs: `&gt;` starts no quote.
 */
export const unescapeHtml = (text: string): string =>
  text.replaceAll(/&(?:#39|amp|gt|lt|quot);/g, (escaped) => CHARACTERS[escaped] ?? escaped);
