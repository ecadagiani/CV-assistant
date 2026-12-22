/** runToolCall: the calls it refuses, and the tools that fail. */
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import type { ToolContext } from './types.ts';

import { logError } from '../../../utils/logger/index.ts';
import { runToolCall } from './runToolCall.ts';
import { defineTool } from './types.ts';

const run = vi.fn(({ word }: { word: string }) => Promise.resolve(`found ${word}`));
const lookup = defineTool({
  description: 'Looks a word up.',
  input: z.strictObject({ word: z.string().trim().min(1) }),
  kind: 'lookup',
  name: 'lookup',
  run,
});

/** Runs one call, and returns the text for the model with the calls recorded on the message. */
async function call(name: string, input: unknown) {
  // only the field that the layer writes
  const context = { message: { toolCalls: [] }, previousKnowledgeIds: [] } as unknown as ToolContext;
  const reply = await runToolCall({ id: 'call', input, name }, [lookup], context);
  return { reply, toolCalls: context.message.toolCalls };
}

describe('runToolCall', () => {
  it('runs the tool with the input that its schema gives, and records it', async () => {
    expect(await call('lookup', { word: ' zebu ' })).toStrictEqual({
      reply: 'found zebu',
      toolCalls: [{ input: { word: 'zebu' }, name: 'lookup' }],
    });
    expect(logError).not.toHaveBeenCalled();
  });

  it.each([
    ['a name that no tool has', 'invented', { word: 'zebu' }, 'Error: there is no tool named invented.'],
    ['a value that the schema refuses', 'lookup', { word: ' ' }, 'Error: invalid input.'],
    ['an unknown field', 'lookup', { extra: 1, word: 'zebu' }, 'Error: invalid input.'],
    ['arguments that were not JSON', 'lookup', undefined, 'Error: invalid input.'],
  ])('neither runs nor records a call with %s, and logs it', async (_case, name, input, error) => {
    const { reply, toolCalls } = await call(name, input);

    expect(reply).toContain(error);
    expect(run).not.toHaveBeenCalled();
    expect(toolCalls).toStrictEqual([]);
    expect(logError).toHaveBeenCalledOnce();
  });

  it('logs the error of a tool that fails, without giving it to the model', async () => {
    run.mockRejectedValueOnce(new Error('Redis down at 10.0.0.1'));

    const { reply } = await call('lookup', { word: 'zebu' });

    expect(reply).toBe('Error: the tool failed. Answer without it.');
    expect(logError).toHaveBeenCalledOnce();
  });
});
