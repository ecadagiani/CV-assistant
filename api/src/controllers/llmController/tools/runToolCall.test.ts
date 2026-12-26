import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { fakeToolContext } from '../../../../test/helpers/fakeToolContext.ts';
import { logError, logInfo } from '../../../utils/logger.ts';
import { runToolCall } from './runToolCall.ts';
import { defineTool } from './types.ts';

const lookUp = vi.fn(() => Promise.resolve('The zebu has a hump.'));
const draw = vi.fn<() => string | undefined>();

const TOOLS = [
  defineTool({
    description: 'Looks an animal up.',
    inputSchema: z.strictObject({ animal: z.string().trim().min(1) }),
    kind: 'lookup',
    name: 'look_up',
    run: lookUp,
  }),
  defineTool({
    description: 'Draws an animal under the answer.',
    inputSchema: z.strictObject({ animal: z.enum(['zebu', 'yak']) }),
    kind: 'action',
    name: 'draw',
    run: draw,
  }),
];

describe('runToolCall', () => {
  it('should give the model what a lookup finds, which it needs to answer', async () => {
    const reply = await runToolCall({ id: '1', input: { animal: 'zebu' }, name: 'look_up' }, TOOLS, fakeToolContext());

    expect(reply).toStrictEqual({ isLookup: true, text: 'The zebu has a hump.' });
  });

  it('should tell the model that an action is done, which needs no other answer', async () => {
    const reply = await runToolCall({ id: '1', input: { animal: 'zebu' }, name: 'draw' }, TOOLS, fakeToolContext());

    expect(reply).toStrictEqual({ isLookup: false, text: 'Done.' });
  });

  it('should run and record a call with the input that its schema gives', async () => {
    const context = fakeToolContext();

    await runToolCall({ id: '1', input: { animal: ' zebu ' }, name: 'look_up' }, TOOLS, context);

    expect(lookUp).toHaveBeenCalledExactlyOnceWith({ animal: 'zebu' }, context);
    expect(context.toolTrace.toolCalls).toStrictEqual([{ input: { animal: 'zebu' }, name: 'look_up' }]);
  });

  it('should record what the model looked for when the lookup fails', async () => {
    lookUp.mockRejectedValue(new Error('Redis down'));
    const context = fakeToolContext();

    await runToolCall({ id: '1', input: { animal: 'zebu' }, name: 'look_up' }, TOOLS, context);

    expect(context.toolTrace.toolCalls).toStrictEqual([{ input: { animal: 'zebu' }, name: 'look_up' }]);
  });

  it('should tell the model why an action refuses its call, which is not recorded', async () => {
    draw.mockReturnValue('one drawing is enough.');
    const context = fakeToolContext();

    const reply = await runToolCall({ id: '1', input: { animal: 'zebu' }, name: 'draw' }, TOOLS, context);

    expect(reply).toStrictEqual({ isLookup: false, text: 'Refused: one drawing is enough.' });
    expect(context.toolTrace.toolCalls).toStrictEqual([]);
  });

  it('should refuse a name that no tool has', async () => {
    const reply = await runToolCall({ id: '1', input: { animal: 'zebu' }, name: 'sing' }, TOOLS, fakeToolContext());

    expect(reply).toStrictEqual({ isLookup: false, text: 'Error: there is no tool named sing.' });
  });

  it.each([
    ['an empty value', { animal: ' ' }],
    ['an unknown field', { animal: 'zebu', color: 'red' }],
    ['arguments that were not JSON', undefined],
  ])('should neither run nor record a call with %s', async (_case, input) => {
    const context = fakeToolContext();

    const reply = await runToolCall({ id: '1', input, name: 'look_up' }, TOOLS, context);

    expect(reply.text).toMatch(/^Error: invalid input\.\n/);
    expect(lookUp).not.toHaveBeenCalled();
    expect(context.toolTrace.toolCalls).toStrictEqual([]);
  });

  it.each([
    ['look_up', true],
    ['draw', false],
  ])('should tell a lookup from an action even when their input is refused: %s, %s', async (name, isLookup) => {
    const reply = await runToolCall({ id: '1', input: {}, name }, TOOLS, fakeToolContext());

    expect(reply.isLookup).toBe(isLookup);
  });

  it('should log the name of the tool, without its input', async () => {
    const context = { ...fakeToolContext(), logContext: { userId: 'visitor' } };

    await runToolCall({ id: '1', input: { animal: 'zebu' }, name: 'look_up' }, TOOLS, context);

    expect(logInfo).toHaveBeenCalledExactlyOnceWith({ userId: 'visitor' }, 'LLM tool', { name: 'look_up' });
  });

  it.each([
    ['LLM tool refused: unknown name', { name: 'sing' }],
    ['LLM tool refused: invalid input', { name: 'look_up', reason: expect.any(String) as string }],
  ])('should log "%s" with %j', async (log, details) => {
    const context = { ...fakeToolContext(), logContext: { userId: 'visitor' } };

    await runToolCall({ id: '1', input: { animal: 3 }, name: details.name }, TOOLS, context);

    expect(logError).toHaveBeenCalledExactlyOnceWith({ userId: 'visitor' }, log, details);
  });

  it('should log the error of a tool, and hide it from the model', async () => {
    const context = { ...fakeToolContext(), logContext: { userId: 'visitor' } };
    const error = new Error('Redis down at 10.0.0.1');
    lookUp.mockRejectedValue(error);

    const reply = await runToolCall({ id: '1', input: { animal: 'zebu' }, name: 'look_up' }, TOOLS, context);

    expect(reply).toStrictEqual({ isLookup: true, text: 'Error: the tool failed. Answer without it.' });
    expect(logError).toHaveBeenCalledExactlyOnceWith({ userId: 'visitor' }, 'LLM tool failed', {
      error,
      name: 'look_up',
    });
  });

  it('should tell the model to answer without an action when it fails', async () => {
    draw.mockThrow(new Error('No pencil'));

    const reply = await runToolCall({ id: '1', input: { animal: 'zebu' }, name: 'draw' }, TOOLS, fakeToolContext());

    expect(reply).toStrictEqual({ isLookup: false, text: 'Error: the tool failed. Answer without it.' });
  });
});
