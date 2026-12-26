const MAX_OVERFLOW = 20;

/** Cuts a text at the end of the word that crosses the limit, at most 20 characters after it. */
export function cutAfterWord(text: string, limit: number): string {
  const wordEnd = text.indexOf(' ', limit);
  const end = wordEnd === -1 ? text.length : wordEnd;
  return text.slice(0, Math.min(end, limit + MAX_OVERFLOW));
}

/** Cuts a text like `cutAfterWord`, and ends it with `...` when words are missing. */
export function sliceAddEllipsis(text: string, limit: number): string {
  const start = cutAfterWord(text, limit);
  return start.length < text.length ? `${start}...` : start;
}
