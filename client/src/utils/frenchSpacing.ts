import { replaceNarrowSpaces } from './narrowSpaces';

const SPACE_BESIDE_MARK = / (?=[:;?!%»])|(?<=«) /g;

/**
 * Keeps each French punctuation mark on the line of its word: a no-break space before `: ; ? ! % »` and after `«`. It
 * only changes spaces that are there, so `12:30` and an address stay as they are.
 *
 * Only for a text as the page shows it: not for the source of a Markdown answer, where a space can belong to code or to
 * the message that a link sends, nor for what the visitor wrote.
 */
export const frenchSpacing = (text: string): string =>
  replaceNarrowSpaces(text).replaceAll(SPACE_BESIDE_MARK, '\u00A0');
