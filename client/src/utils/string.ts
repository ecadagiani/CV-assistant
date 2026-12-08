export function regexIndexOf(string: string, regex: RegExp, startpos?: number): number {
  const indexOf = string.substring(startpos ?? 0).search(regex);
  return indexOf >= 0 ? indexOf + (startpos ?? 0) : indexOf;
}

/**
 * Finds the last index of a regex match in a string
 * @param string The string to search in
 * @param regex The regular expression to search for
 * @param startpos Optional starting position to search from (defaults to end of string)
 * @returns The index of the last match, or -1 if no match found
 */
export function regexLastIndexOf(string: string, regex: RegExp, startpos?: number): number {
  const cleanRegex = regex.global
    ? regex
    : // eslint-disable-next-line security/detect-non-literal-regexp -- copy of a RegExp object, with the g flag
      new RegExp(regex.source, `g${regex.ignoreCase ? 'i' : ''}${regex.multiline ? 'm' : ''}`);

  let cleanStartPos = startpos;
  if (cleanStartPos === undefined) {
    cleanStartPos = string.length;
  } else if (cleanStartPos < 0) {
    cleanStartPos = 0;
  }

  const stringToWorkWith = string.substring(0, cleanStartPos + 1);
  let lastIndexOf = -1;
  let nextStop = 0;
  let result;
  while ((result = cleanRegex.exec(stringToWorkWith)) != null) {
    lastIndexOf = result.index;
    cleanRegex.lastIndex = ++nextStop;
  }
  return lastIndexOf;
}

/**
 * Slices a string without breaking words, optionally adding an ellipsis
 * @param str The string to slice
 * @param start The starting index to slice from
 * @param end The ending index to slice to
 * @param ellipsis Optional ellipsis string to append (defaults to '...')
 * @returns The sliced string, trimmed to the last complete word (hard cut when it has no whitespace), with optional ellipsis
 */
export function sliceWithoutBreakWord(str: string, start: number, end: number, ellipsis = '...'): string {
  if (str.length <= end) {
    return str;
  }
  let trimmedString = str.substring(start, end);
  // re-trim if we are in the middle of a word; without any whitespace (a long URL), keep the hard cut
  const lastSpaceIndex = regexLastIndexOf(trimmedString, /\s/);
  if (lastSpaceIndex > 0) {
    trimmedString = trimmedString.substring(0, lastSpaceIndex);
  }
  return `${trimmedString}${ellipsis}`;
}

export function escapeForId(str: string): string {
  return str.replace(/[^a-zA-Z0-9-_]/g, '_');
}
