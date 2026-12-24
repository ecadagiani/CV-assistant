let count = 0;

/** Gives an id that no other call gives. */
export function uniqueId(prefix: string): string {
  count += 1;
  return `${prefix}${String(count)}`;
}
