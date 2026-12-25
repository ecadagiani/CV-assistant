let count = 0;

export function uniqueId(prefix: string): string {
  count += 1;
  return `${prefix}${String(count)}`;
}
