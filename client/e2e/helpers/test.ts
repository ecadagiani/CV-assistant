import { test as base } from '@playwright/test';

/** Takes WebGL2 from a page, before its first script. */
export function removeWebgl2(): void {
  type GetContext = (this: HTMLCanvasElement, kind: string, ...options: unknown[]) => unknown;
  const getContext = Reflect.get(HTMLCanvasElement.prototype, 'getContext') as GetContext;
  const getOther: GetContext = function getOther(kind, ...options) {
    return kind === 'webgl2' ? null : getContext.call(this, kind, ...options);
  };
  Reflect.set(HTMLCanvasElement.prototype, 'getContext', getOther);
}

/**
 * The `test` of every spec. The page shows the flat image of the head, unless the spec asks for WebGL2: without a graphics
 * card, the processor draws the head, and its first image holds a page for seconds.
 */
export const test = base.extend<{ hasWebgl2: boolean }>({
  context: async ({ context, hasWebgl2 }, provide) => {
    if (!hasWebgl2) await context.addInitScript(removeWebgl2);
    await provide(context);
  },
  hasWebgl2: [false, { option: true }],
});
