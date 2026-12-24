import type { ChatContext, ChatMiddleware } from './types.ts';

/** Runs the middlewares in order, as Koa does: each one decides when, and if, the ones after it run. */
export async function runChain(chain: readonly ChatMiddleware[], context: ChatContext): Promise<void> {
  const [middleware, ...rest] = chain;
  await middleware?.(context, () => runChain(rest, context));
}
