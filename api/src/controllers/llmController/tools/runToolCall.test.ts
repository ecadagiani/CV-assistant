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

const runMark = vi.fn();
const mark = defineTool({
  description: 'Marks the answer.',
  input: z.strictObject({ color: z.enum(['blue', 'red']) }),
  kind: 'action',
  name: 'mark',
  run: runMark,
});

/** Runs one call, and returns the reply with the calls recorded on the message. */
async function call(name: string, input: unknown) {
  // only the fields that the layer reads or writes
  const message = { conversation: 'conversation-id', toolCalls: [] };
  const context = { message, previousKnowledgeIds: [], userId: 'user-id' } as unknown as ToolContext;
  const reply = await runToolCall({ id: 'call', input, name }, [lookup, mark], context);
  return { reply, toolCalls: context.message.toolCalls };
}

describe('runToolCall', () => {
  it('runs a lookup with the input that its schema gives, and records it', async () => {
    expect(await call('lookup', { word: ' zebu ' })).toStrictEqual({
      reply: { needsAnswer: true, text: 'found zebu' },
      toolCalls: [{ input: { word: 'zebu' }, name: 'lookup' }],
    });
    expect(logError).not.toHaveBeenCalled();
  });

  it('runs an action, which needs no other answer of the model', async () => {
    expect(await call('mark', { color: 'blue' })).toStrictEqual({
      reply: { needsAnswer: false, text: 'Done.' },
      toolCalls: [{ input: { color: 'blue' }, name: 'mark' }],
    });
  });

  it.each([
    ['a name that no tool has', 'invented', { word: 'zebu' }, false, 'Error: there is no tool named invented.'],
    ['a value that the schema refuses', 'lookup', { word: ' ' }, true, 'Error: invalid input.'],
    ['an unknown field', 'lookup', { extra: 1, word: 'zebu' }, true, 'Error: invalid input.'],
    ['arguments that were not JSON', 'lookup', undefined, true, 'Error: invalid input.'],
    ['a value that an action refuses', 'mark', { color: 'green' }, false, 'Error: invalid input.'],
  ])('neither runs nor records a call with %s, and logs it', async (_case, name, input, needsAnswer, error) => {
    const { reply, toolCalls } = await call(name, input);

    expect(reply).toStrictEqual({ needsAnswer, text: expect.stringContaining(error) as string });
    expect(run).not.toHaveBeenCalled();
    expect(runMark).not.toHaveBeenCalled();
    expect(toolCalls).toStrictEqual([]);
    expect(logError).toHaveBeenCalledExactlyOnceWith(
      { conversationId: 'conversation-id', userId: 'user-id' },
      expect.any(String),
      expect.objectContaining({ name }),
    );
  });

  it.each([
    ['lookup', { word: 'zebu' }, true],
    ['mark', { color: 'blue' }, false],
  ])('logs the error of %s when it fails, without giving it to the model', async (name, input, needsAnswer) => {
    const error = new Error('Redis down at 10.0.0.1');
    run.mockRejectedValueOnce(error);
    runMark.mockRejectedValueOnce(error);

    const { reply } = await call(name, input);

    expect(reply).toStrictEqual({ needsAnswer, text: 'Error: the tool failed. Answer without it.' });
    expect(logError).toHaveBeenCalledOnce();
  });
});
