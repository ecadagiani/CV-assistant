/** The narrow no-break space, which the font of the page does not draw. */
const NARROW_SPACE = /\u202F/g;
/** A space before a high punctuation mark. Not when a word follows the mark: `:name` and `![alt]` are Markdown. */
const SPACE_BEFORE_MARK = /(?<=\S) (?=»|[:;?!%](?![\p{L}\p{N}[]))/gu;
const SPACE_AFTER_QUOTE = /(?<=«) (?=\S)/g;

/**
 * Gives a French text its no-break spaces, before `: ; ? ! % »` and after `«`, so that no line starts with a mark that
 * lost its word. It only changes spaces that are there: `12:30` or an address stay as they are.
 */
export function frenchSpacing(text: string): string {
  return text
    .replaceAll(NARROW_SPACE, '\u00A0')
    .replaceAll(SPACE_BEFORE_MARK, '\u00A0')
    .replaceAll(SPACE_AFTER_QUOTE, '\u00A0');
}
