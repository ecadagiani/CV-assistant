const CHARACTERS: Record<string, string> = { '&#39;': "'", '&amp;': '&', '&gt;': '>', '&lt;': '<', '&quot;': '"' };

/**
 * Decodes the characters that are escaped in some stored messages and cached answers. Markdown decodes them too, but not in
 * code, nor as signs: `&gt;` starts no quote.
 */
export const unescapeHtml = (text: string): string =>
  text.replaceAll(/&(?:#39|amp|gt|lt|quot);/g, (escaped) => CHARACTERS[escaped] ?? escaped);
