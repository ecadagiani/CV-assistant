import { replaceNarrowSpaces } from './narrowSpaces';

const SPACE_BESIDE_MARK = / (?=[:;?!%»])|(?<=«) /g;

/**
 * Keeps each French mark on the line of its word: a no-break space before `: ; ? ! % »` and after `«`. It only changes
 * spaces that are there, so `12:30` and an address stay as they are.
 *
 * It takes a text as the page shows it. Never the source of an answer in Markdown, where a space can belong to code or to
 * the message that a link sends, nor what the visitor wrote.
 */
export const frenchSpacing = (text: string): string =>
  replaceNarrowSpaces(text).replaceAll(SPACE_BESIDE_MARK, '\u00A0');
