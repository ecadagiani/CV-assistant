/** runToolCall: the calls it refuses, and the tools that fail. */
import { describe, expect, it } from 'vitest';

import { fakeContext, lookup, mark, runLookup, runMark } from '../../../../test/helpers/fakeTools.ts';
import { logError } from '../../../utils/logger/index.ts';
import { runToolCall } from './runToolCall.ts';

/** Runs one call, and returns its context, the reply, and the calls recorded on the message. */
async function call(name: string, input: unknown) {
  const context = fakeContext();
  const reply = await runToolCall({ id: 'call', input, name }, [lookup, mark], context);
  return { context, reply, toolCalls: context.message.toolCalls };
}

describe('runToolCall', () => {
  it('runs a lookup with the input that its schema gives, and records it', async () => {
    const { context, reply, toolCalls } = await call('lookup', { word: ' zebu ' });

    expect(runLookup).toHaveBeenCalledExactlyOnceWith({ word: 'zebu' }, context);
    expect(reply).toStrictEqual({ needsAnswer: true, text: 'found zebu' });
    expect(toolCalls).toStrictEqual([{ input: { word: 'zebu' }, name: 'lookup' }]);
    expect(logError).not.toHaveBeenCalled();
  });

  it('runs an action the same way, which needs no other answer of the model', async () => {
    const { context, reply, toolCalls } = await call('mark', { color: ' blue ' });

    expect(runMark).toHaveBeenCalledExactlyOnceWith({ color: 'blue' }, context);
    expect(reply).toStrictEqual({ needsAnswer: false, text: 'Done.' });
    expect(toolCalls).toStrictEqual([{ input: { color: 'blue' }, name: 'mark' }]);
  });

  it('gives the model the reason of an action that refuses its call, without recording it', async () => {
    runMark.mockReturnValueOnce('one mark is enough.');

    const { reply, toolCalls } = await call('mark', { color: 'blue' });

    expect(reply).toStrictEqual({ needsAnswer: false, text: 'Refused: one mark is enough.' });
    expect(toolCalls).toStrictEqual([]);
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
    expect(runLookup).not.toHaveBeenCalled();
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
    runLookup.mockRejectedValueOnce(error);
    runMark.mockRejectedValueOnce(error);

    const { reply } = await call(name, input);

    expect(reply).toStrictEqual({ needsAnswer, text: 'Error: the tool failed. Answer without it.' });
    expect(logError).toHaveBeenCalledOnce();
  });
});
