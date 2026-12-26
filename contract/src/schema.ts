import type { $ZodType, output } from 'zod/v4/core';

/* eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters --
   the standard exact equality of two types: T only serves to compare how A and B behave */
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

/** Flattens intersections, so that `A & B` equals the single object that a schema infers. */
type Expand<T> = T extends object ? { [Key in keyof T]: Expand<T[Key]> } : T;

/**
 * Ties a schema to a type of the contract: the code does not compile when what the schema reads is not exactly T. Gives
 * the schema as it is.
 *
 * It only compares types, so it cannot see a schema that accepts more than its type says: a transform, `custom`,
 * `coerce`, `catch`, and `object({})`, which accepts any object: write `record(string(), never())` for an empty one.
 */
export const matches =
  <T>() =>
  <Schema extends $ZodType>(
    schema: (Equal<Expand<output<Schema>>, Expand<T>> extends true
      ? unknown
      : { error: 'the output of the schema differs from the contract type' }) &
      Schema,
  ): Schema =>
    schema;
