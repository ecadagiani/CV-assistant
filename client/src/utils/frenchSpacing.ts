/** The narrow no-break space, which the font of the page does not draw. */
const NARROW_SPACE = /\u202F/g;
const SPACE_BESIDE_MARK = / (?=[:;?!%»])|(?<=«) /g;

/**
 * Gives a piece of French text its no-break spaces, before `: ; ? ! % »` and after `«`, so that no line starts with a
 * mark that lost its word. It only changes spaces that are there: `12:30` or an address stay as they are.
 *
 * It takes a text as the page shows it: one of src/i18n/fr, or one text node of an answer written in Markdown, outside
 * `code`. Never the source of that answer, where a space may belong to code or to the message that an intent link
 * sends, nor what the visitor wrote.
 */
export const frenchSpacing = (text: string): string =>
  text.replaceAll(NARROW_SPACE, '\u00A0').replaceAll(SPACE_BESIDE_MARK, '\u00A0');
