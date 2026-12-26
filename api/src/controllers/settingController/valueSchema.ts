import { z } from 'zod';

import { getDefaultValue } from './defaults.ts';

// some old settings hold their number as a text
const numberText = z.string().trim().min(1).pipe(z.coerce.number());
const numberSchema = z.union([z.number(), numberText], 'Expected a number');

// the admin stores an emptied field as 0
const emptiedText = z.literal(0).transform(() => '');
const textSchema = z.union([z.string(), emptiedText], 'Expected a text');

/** A setting keeps the type of its default. One without a default is never read by the code, and accepts any value. */
export function settingValueSchema(key: string): z.ZodType {
  switch (typeof getDefaultValue(key)) {
    case 'number':
      return numberSchema;
    case 'string':
      return textSchema;
    default:
      return z.unknown();
  }
}
