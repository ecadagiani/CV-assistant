const OBJECT_ID_PATTERN = /^[\da-f]{24}$/i;

/**
 * The id received from a visitor, when it is the string of an ObjectId: 24 hexadecimal characters.
 * Anything else, such as an object that Mongoose would read as a query operator, gives undefined.
 */
export function validObjectId(value: unknown): string | undefined {
  return typeof value === 'string' && OBJECT_ID_PATTERN.test(value) ? value : undefined;
}
