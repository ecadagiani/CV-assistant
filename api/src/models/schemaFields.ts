/**
 * One definition for each field of a document whose type is written by hand: a schema that `satisfies` it can neither lack
 * a field nor have another one. Mongoose adds the dates.
 */
export type SchemaFields<Document> = Record<Exclude<keyof Document, 'createdAt' | 'updatedAt'>, unknown>;
