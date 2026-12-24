import { describe, expect, it, vi } from 'vitest';

import { fakeContext } from '../../test/helpers/chatFakes.ts';
import { runChain } from './runChain.ts';

describe('runChain', () => {
  it('should give the context to a step when the one before calls next', async () => {
    const context = fakeContext();
    const secondStep = vi.fn();

    await runChain([(_context, next) => next(), secondStep], context);

    expect(secondStep).toHaveBeenCalledExactlyOnceWith(context, expect.any(Function));
  });

  it('should leave the next steps out when a step does not call next', async () => {
    const secondStep = vi.fn();

    await runChain([() => Promise.resolve(), secondStep], fakeContext());

    expect(secondStep).not.toHaveBeenCalled();
  });

  it('should fail with the error of a step, whatever its place', async () => {
    const answer = runChain(
      [(_context, next) => next(), () => Promise.reject(new Error('Dialogflow down'))],
      fakeContext(),
    );

    await expect(answer).rejects.toThrow('Dialogflow down');
  });

  it('should end when the last step calls next', async () => {
    const lastStep = vi.fn((_context: unknown, next: () => Promise<void>) => next());

    await runChain([lastStep], fakeContext());

    expect(lastStep).toHaveBeenCalledOnce();
  });
});
