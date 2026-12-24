/** An id of MongoDB, as its 24 hexadecimal characters. */
export const OBJECT_ID_PATTERN = /^[\da-f]{24}$/i;

/** An id received from a visitor, or undefined: Mongoose would read an object in its place as a query operator. */
export function validObjectId(value: unknown): string | undefined {
  return typeof value === 'string' && OBJECT_ID_PATTERN.test(value) ? value : undefined;
}
