/** Two tools for the tests of the tool layer, one of each kind, and the context they run in. */
import { vi } from 'vitest';
import { z } from 'zod';

import type { ToolContext } from '../../src/controllers/llmController/tools/types.ts';

import { defineTool } from '../../src/controllers/llmController/tools/types.ts';

export const runLookup = vi.fn(({ word }: { word: string }) => Promise.resolve(`found ${word}`));
export const lookup = defineTool({
  description: 'Looks a word up.',
  input: z.strictObject({ word: z.string().trim().min(1) }),
  kind: 'lookup',
  name: 'lookup',
  run: runLookup,
});

export const runMark = vi.fn();
export const mark = defineTool({
  description: 'Marks the answer.',
  input: z.strictObject({
    color: z
      .string()
      .trim()
      .pipe(z.enum(['blue', 'red']))
      .optional(),
  }),
  kind: 'action',
  name: 'mark',
  run: runMark,
});

export function fakeContext(fields: { responseId?: string } = {}): ToolContext {
  // only the fields that the layer reads or writes
  const message = { conversation: 'conversation-id', toolCalls: [], ...fields };
  return { message, previousKnowledgeIds: [], userId: 'user-id' } as unknown as ToolContext;
}
