import { expect, it } from 'vitest';
import { z } from 'zod';

import { matches } from './schema.ts';

type Visitor = {
  language?: string | undefined;
  name: string;
  vehicle: { nbWheels: number; type: 'car' } | { type: 'boat' };
};

const boat = z.object({ type: z.literal('boat') });
const car = z.object({ nbWheels: z.number(), type: z.literal('car') });
const visitor = z.object({
  language: z.string().optional(),
  name: z.string(),
  vehicle: z.discriminatedUnion('type', [boat, car]),
});

it('should give the schema as it is when it reads the type', () => {
  expect(matches<Visitor>()(visitor)).toBe(visitor);
});

// checked by the compiler: an error that is not there is an error too
it('should not compile when the schema reads another type', () => {
  // @ts-expect-error -- `language` is missing
  matches<Visitor>()(visitor.omit({ language: true }));
  // @ts-expect-error -- `age` is not in the type
  matches<Visitor>()(visitor.extend({ age: z.number() }));
  // @ts-expect-error -- `vehicle` lacks the boat
  matches<Visitor>()(visitor.extend({ vehicle: car }));
  // @ts-expect-error -- `language` must be optional
  matches<Visitor>()(visitor.extend({ language: z.string() }));
  // @ts-expect-error -- `name` is a string
  matches<Visitor>()(visitor.extend({ name: z.number() }));

  expect(matches).toBeDefined();
});
