/** The canvas and the graphics context, with renderers that the test hands over when it wants. */
import { act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Renderer } from './renderer.ts';

import { createFlatRenderer } from './flatRenderer.ts';
import { createScreen } from './screen.ts';
import { createWebglRenderer } from './webglRenderer.ts';

vi.mock('./webglRenderer.ts', () => ({ createWebglRenderer: vi.fn<typeof createWebglRenderer>() }));
vi.mock('./flatRenderer.ts', () => ({ createFlatRenderer: vi.fn<typeof createFlatRenderer>() }));

const fakeRenderer = () => ({ dispose: vi.fn<Renderer['dispose']>(), draw: vi.fn<Renderer['draw']>() });
const loseContext = vi.fn<() => void>();
const isContextLost = vi.fn<() => boolean>();
let host: HTMLElement;
/** Ends the builds, from the first one started to the last one. */
let builds: ((renderer: null | Renderer) => void)[];

const finish = (build: number, renderer: null | Renderer) =>
  act(async () => {
    builds[build]?.(renderer);
    await Promise.resolve();
  });
const tell = (canvas: Element | undefined, event: 'webglcontextlost' | 'webglcontextrestored') =>
  canvas?.dispatchEvent(new Event(event, { cancelable: true }));
/** The canvas made for WebGL2, which is not always in the host. */
const liveCanvas = () => vi.mocked(createWebglRenderer).mock.lastCall?.[0];

beforeEach(() => {
  builds = [];
  loseContext.mockReset();
  isContextLost.mockReset().mockReturnValue(false);
  vi.mocked(createFlatRenderer).mockReset().mockImplementation(fakeRenderer);
  vi.mocked(createWebglRenderer)
    .mockReset()
    .mockImplementation(async () => new Promise((resolve) => builds.push(resolve)));
  const context = { getExtension: () => ({ loseContext }), isContextLost };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as unknown as WebGL2RenderingContext);
  host = document.createElement('div');
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the graphics context', () => {
  it('is released at the end, and its loss does not touch the next screen of the host', async () => {
    const former = createScreen(host, vi.fn());
    const formerCanvas = liveCanvas();
    await finish(0, fakeRenderer());
    former.destroy();

    expect(loseContext).toHaveBeenCalledOnce();

    createScreen(host, vi.fn());
    await finish(1, fakeRenderer());
    tell(formerCanvas, 'webglcontextlost'); // a browser says it later

    expect(host.firstElementChild).toBe(liveCanvas());
  });

  it('is released when a shader is refused, and does not come back', async () => {
    const screen = createScreen(host, vi.fn());
    await finish(0, null);

    expect(screen.isFlat()).toBe(true);
    expect(loseContext).toHaveBeenCalledOnce();

    const flat = host.firstElementChild;
    tell(liveCanvas(), 'webglcontextlost');
    tell(liveCanvas(), 'webglcontextrestored');

    expect(host.firstElementChild).toBe(flat);
    expect(createWebglRenderer).toHaveBeenCalledOnce();
  });
});

describe('a context that is lost while the shaders compile', () => {
  it('waits for the next build, whatever the former one gives', async () => {
    for (const former of [null, fakeRenderer()]) {
      builds = [];
      const screen = createScreen(host, vi.fn());
      tell(liveCanvas(), 'webglcontextlost');
      tell(liveCanvas(), 'webglcontextrestored');
      await finish(0, former);

      expect(screen.isFlat()).toBe(true);
      expect(loseContext).not.toHaveBeenCalled();

      await finish(1, fakeRenderer());

      expect(screen.isFlat()).toBe(false);
      expect(host.firstElementChild).toBe(liveCanvas());
    }
  });

  it('does not take the build that it ends for a refused shader', async () => {
    const screen = createScreen(host, vi.fn());
    isContextLost.mockReturnValue(true);
    await finish(0, null); // before the browser says that the context is lost

    expect(loseContext).not.toHaveBeenCalled();

    isContextLost.mockReturnValue(false);
    tell(liveCanvas(), 'webglcontextrestored');
    await finish(1, fakeRenderer());

    expect(screen.isFlat()).toBe(false);
  });

  it('throws away what was built for it', async () => {
    const [former, next] = [fakeRenderer(), fakeRenderer()];
    createScreen(host, vi.fn());
    tell(liveCanvas(), 'webglcontextlost');
    tell(liveCanvas(), 'webglcontextrestored');
    await finish(0, former);
    await finish(1, next);

    expect(former.dispose).toHaveBeenCalledOnce();
    expect(next.dispose).not.toHaveBeenCalled();
  });
});
