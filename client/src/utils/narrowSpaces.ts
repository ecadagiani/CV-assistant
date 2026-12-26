/** The font of the page does not draw the narrow no-break space: the ordinary one takes its place. */
export const replaceNarrowSpaces = (text: string): string => text.replaceAll('\u202F', '\u00A0');
