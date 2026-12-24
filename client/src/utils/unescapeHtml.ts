const CHARACTERS: Record<string, string> = { '&#39;': "'", '&amp;': '&', '&gt;': '>', '&lt;': '<', '&quot;': '"' };

/**
 * Gives back the escaped characters that some stored messages and cached answers hold. Markdown would decode them by
 * itself, but not in its code, nor where they are signs: `&gt;` starts no quote.
 */
export const unescapeHtml = (text: string): string =>
  text.replaceAll(/&(?:#39|amp|gt|lt|quot);/g, (escaped) => CHARACTERS[escaped] ?? escaped);
