import { expect, it } from 'vitest';
import { z } from 'zod';

import { matches } from './schema.ts';

type Visitor = {
  language?: string | undefined;
  name: string;
  vehicle: { type: 'boat' } | { type: 'car'; wheelCount: number };
};

const boat = z.object({ type: z.literal('boat') });
const car = z.object({ type: z.literal('car'), wheelCount: z.number() });
const visitorSchema = z.object({
  language: z.string().optional(),
  name: z.string(),
  vehicle: z.discriminatedUnion('type', [boat, car]),
});

it('should give the schema as it is when it reads the type', () => {
  expect(matches<Visitor>()(visitorSchema)).toBe(visitorSchema);
});

// checked by the compiler: an error that is not there is an error too
it('should not compile when the schema reads another type', () => {
  // @ts-expect-error -- `language` is missing
  matches<Visitor>()(visitorSchema.omit({ language: true }));
  // @ts-expect-error -- `age` is not in the type
  matches<Visitor>()(visitorSchema.extend({ age: z.number() }));
  // @ts-expect-error -- `vehicle` lacks the boat
  matches<Visitor>()(visitorSchema.extend({ vehicle: car }));
  // @ts-expect-error -- `language` must be optional
  matches<Visitor>()(visitorSchema.extend({ language: z.string() }));
  // @ts-expect-error -- `name` is a string
  matches<Visitor>()(visitorSchema.extend({ name: z.number() }));

  expect(matches).toBeDefined();
});
