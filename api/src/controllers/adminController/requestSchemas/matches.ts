import type { z } from 'zod';

/* eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters --
   the standard exact equality of two types: T only serves to compare how A and B behave */
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

/** Flattens intersections, so that `A & B` equals the single object a schema infers. */
type Expand<T> = T extends object ? { [Key in keyof T]: Expand<T[Key]> } : T;

/**
 * Ties a schema to a type of the contract: returns the schema as it is, and fails to compile when its
 * output type is not exactly T (a missing or extra key, a missing member of a union, another type).
 * The type stays the source: after a change of the contract, the schema no longer compiles until it follows.
 * Copy of client/src/utils/schema.ts.
 *
 * It compares types only, so it cannot see a schema that accepts more values than its output type says:
 * `transform`, `z.custom<T>()`, `z.coerce`, `.catch()`, and `z.object({})` for an empty object (it accepts
 * any object, write `z.record(z.string(), z.never())`). Use them only where a comment says why.
 */
export const matches =
  <T>() =>
  <Schema extends z.ZodType>(
    schema: (Equal<Expand<z.output<Schema>>, Expand<T>> extends true
      ? unknown
      : { error: 'the output of the schema differs from the contract type' }) &
      Schema,
  ): Schema =>
    schema;
