import type { LocalizedText } from '@cv-assistant/contract/payloads.ts';

/** Reads a text of the server: one that comes in both languages follows the language of the page. */
export function localize(text: LocalizedText, language: string): string {
  if (typeof text === 'string') return text;
  return language === 'fr' ? text.fr : text.en;
}
