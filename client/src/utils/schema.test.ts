import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { matches } from './schema.ts';

type Vehicle = { nbWheel: number; type: 'car' } | { type: 'human' };

interface Visitor {
  language?: string | undefined;
  name: string;
  vehicle: Vehicle;
}

const car = z.object({ nbWheel: z.number(), type: z.literal('car') });
const human = z.object({ type: z.literal('human') });

describe('matches', () => {
  it('returns the schema as it is when its output is the type', () => {
    const schema = z.object({
      language: z.string().optional(),
      name: z.string(),
      vehicle: z.discriminatedUnion('type', [car, human]),
    });

    expect(matches<Visitor>()(schema)).toBe(schema);
  });

  it('does not compile when the schema differs from the type', () => {
    const base = { language: z.string().optional(), name: z.string() };
    const missingKey = z.object({ name: z.string(), vehicle: human });
    const extraKey = z.object({ ...base, age: z.number(), vehicle: z.discriminatedUnion('type', [car, human]) });
    const missingMember = z.object({ ...base, vehicle: car });
    const requiredInsteadOfOptional = z.object({ ...base, language: z.string(), vehicle: human });
    const otherType = z.object({ ...base, name: z.number(), vehicle: z.discriminatedUnion('type', [car, human]) });

    // @ts-expect-error -- `language` is missing and `vehicle` lacks the car
    matches<Visitor>()(missingKey);
    // @ts-expect-error -- `age` is not in the type
    matches<Visitor>()(extraKey);
    // @ts-expect-error -- `vehicle` lacks the human
    matches<Visitor>()(missingMember);
    // @ts-expect-error -- `language` must be optional
    matches<Visitor>()(requiredInsteadOfOptional);
    // @ts-expect-error -- `name` is a string
    matches<Visitor>()(otherType);

    expect(true).toBe(true);
  });
});
