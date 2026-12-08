import { describe, expect, it, vi } from 'vitest';

import type { PopulatedConversation } from '../../models/conversation/index.ts';
import type { ChatSocket } from '../types.ts';

import { logError } from '../../utils/logger/index.ts';
import ChatMiddlewareSystem from './index.ts';

type Next = (value: unknown) => Promise<void> | void;
type Middleware = (socket: unknown, conversation: unknown) => (next: Next) => (value: unknown) => Promise<void>;

/** The system only hands the socket and the conversation over to the middlewares: any value does here. */
function createSystem(socket: unknown = null, conversation: unknown = null): ChatMiddlewareSystem {
  return new ChatMiddlewareSystem(socket as ChatSocket, conversation as PopulatedConversation);
}

/** A middleware that records its name, then passes the value with its name appended. */
function step(name: string, calls: string[]): Middleware {
  return () => (next) => async (value) => {
    calls.push(name);
    await next(`${String(value)}>${name}`);
  };
}

function failing(error: Error): Middleware {
  return () => () => () => Promise.reject(error);
}

/** Resolves on the first call of the error middleware. */
function errorCatcher(system: ChatMiddlewareSystem): Promise<{ args: unknown; error: unknown }> {
  return new Promise((resolve) => {
    system.onError(() => () => (error: unknown, args: unknown) => {
      resolve({ args, error });
      return Promise.resolve();
    });
  });
}

describe('ChatMiddlewareSystem', () => {
  it('runs the middlewares in the order of use() and resolves with the value given to the last next', async () => {
    const calls: string[] = [];
    const system = createSystem('socket', 'conversation');
    system.use(step('a', calls));
    system.use(step('b', calls));
    system.use(step('c', calls));

    expect(await system.execute('start')).toBe('start>a>b>c');
    expect(calls).toStrictEqual(['a', 'b', 'c']);
  });

  it('gives each middleware the current socket and conversation', async () => {
    const seen: unknown[] = [];
    const system = createSystem('first socket', 'first conversation');
    const middleware: Middleware = (socket, conversation) => (next) => async (value) => {
      seen.push([socket, conversation]);
      await next(value);
    };
    system.use(middleware);
    system.use(middleware);

    system.setSocket('second socket' as unknown as ChatSocket);
    system.setConversation('second conversation' as unknown as PopulatedConversation);
    await system.execute(null);

    expect(seen).toStrictEqual([
      ['second socket', 'second conversation'],
      ['second socket', 'second conversation'],
    ]);
  });

  it('resolves with the argument when no middleware is registered, but reports a TypeError', async () => {
    const system = createSystem();
    const caught = errorCatcher(system);

    expect(await system.execute('alone')).toBe('alone');
    // characterization: with an empty chain, compose returns resolve itself, whose undefined
    // result has no .catch: the error middlewares receive that TypeError
    expect((await caught).error).toBeInstanceOf(TypeError);
  });

  it('stops the chain when a middleware does not call next, and never resolves', async () => {
    const calls: string[] = [];
    const system = createSystem();
    system.use(step('a', calls));
    system.use(() => () => () => Promise.resolve());
    system.use(step('c', calls));

    const outcome = await Promise.race([
      system.execute('start').then(() => 'resolved'),
      new Promise((resolve) => setTimeout(resolve, 50, 'pending')),
    ]);

    // Characterization: execute() resolves only when the last middleware calls next. A middleware
    // that stops the chain (ban, rate limit, incognito) leaves the promise of execute() pending.
    expect(outcome).toBe('pending');
    expect(calls).toStrictEqual(['a']);
  });

  it('passes the error and the arguments of the failing middleware to the error middlewares', async () => {
    const calls: string[] = [];
    const system = createSystem();
    const caught = errorCatcher(system);
    const error = new Error('boom');
    system.use(step('a', calls));
    system.use(failing(error));
    system.use(step('c', calls));

    const execution = system.execute('start').then(() => 'resolved');

    expect(await caught).toStrictEqual({ args: ['start>a'], error });
    expect(calls).toStrictEqual(['a']);
    // characterization: after an error, execute() never resolves either
    expect(await Promise.race([execution, new Promise((resolve) => setTimeout(resolve, 50, 'pending'))])).toBe(
      'pending',
    );
  });

  it('gives no arguments to the error middlewares when the first middleware fails', async () => {
    // the first middleware is called by execute() itself, outside the try/catch that wraps the others
    const system = createSystem();
    const caught = errorCatcher(system);
    system.use(failing(new Error('first')));
    system.use(step('b', []));

    void system.execute('start');

    expect(await caught).toMatchObject({ args: undefined, error: { message: 'first' } });
  });

  it('runs the error middlewares as a chain of their own', async () => {
    const system = createSystem();
    const order: string[] = [];
    system.onError(() => (next: (error: unknown) => void) => (error: unknown) => {
      order.push('first');
      next(error);
    });
    const caught = errorCatcher(system);
    system.use(step('a', []));
    system.use(failing(new Error('boom')));

    void system.execute('start');
    await caught;

    expect(order).toStrictEqual(['first']);
  });

  it('logs the error when no error middleware is registered', async () => {
    const system = createSystem();
    system.use(step('a', []));
    system.use(failing(new Error('unhandled')));

    void system.execute('start');

    await vi.waitFor(() => {
      expect(vi.mocked(logError)).toHaveBeenCalledWith(
        {},
        'ChatMiddlewareSystem, ERROR on handleError: 0 ErrorMiddleware',
        expect.objectContaining({ message: 'unhandled' }),
      );
    });
  });

  it('logs an error thrown by an error middleware instead of throwing it', async () => {
    const system = createSystem();
    system.onError(() => () => () => {
      throw new Error('error middleware failed');
    });
    system.use(step('a', []));
    system.use(failing(new Error('boom')));

    void system.execute('start');

    await vi.waitFor(() => {
      expect(vi.mocked(logError)).toHaveBeenCalledWith(
        {},
        'ChatMiddlewareSystem: ERROR on ErrorMiddleware:',
        expect.objectContaining({ message: 'error middleware failed' }),
        undefined,
      );
    });
  });
});
