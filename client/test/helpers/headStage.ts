/**
 * A page for the engine of the head, with fake renderers and frames that the test plays. The test file mocks
 * `rendering/webglRenderer.ts` and `rendering/flatRenderer.ts` itself: vi.mock only works there.
 */
import { act } from '@testing-library/react';
import { vi } from 'vitest';

import type { Renderer, Scene } from '../../src/headEngine/rendering/renderer';
import type { HeadInput } from '../../src/headEngine/types';

import { createHead } from '../../src/headEngine';
import { createFlatRenderer } from '../../src/headEngine/rendering/flatRenderer';
import { createWebglRenderer } from '../../src/headEngine/rendering/webglRenderer';
import { stubAnimationFrames } from './animationFrames';
import { HEAD_INPUT } from './headInput';
import { stubResizeObserver } from './resizeObserver';

const fakeRenderer = () => ({ dispose: vi.fn<Renderer['dispose']>(), draw: vi.fn<Renderer['draw']>() });
export const live = fakeRenderer();
export const flat = fakeRenderer();

export function lastScene({ draw }: typeof live): Scene {
  const [scene] = draw.mock.lastCall ?? [];
  if (!scene) throw new Error('nothing was drawn');
  return scene;
}

export function setHeadStage() {
  for (const { dispose, draw } of [live, flat]) {
    dispose.mockReset();
    draw.mockReset();
  }
  vi.mocked(createWebglRenderer).mockReset().mockResolvedValue(live);
  vi.mocked(createFlatRenderer).mockReset().mockReturnValue(flat);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  vi.stubGlobal('devicePixelRatio', 2);
  stubResizeObserver();

  const host = document.createElement('div');
  vi.spyOn(host, 'clientWidth', 'get').mockReturnValue(1440);
  vi.spyOn(host, 'clientHeight', 'get').mockReturnValue(900);

  const stage = {
    /** The only canvas of the host. */
    canvas: () => {
      const [shown, ...others] = host.querySelectorAll('canvas');
      if (!shown || others.length > 0) throw new Error('the host must hold one canvas');
      return shown;
    },
    frames: stubAnimationFrames(),
    head: { destroy: () => undefined, update: () => undefined } as ReturnType<typeof createHead>,
    host,
    /** Lets the shaders be ready. */
    settle: () => act(async () => Promise.resolve()),
    start: async (input: Partial<HeadInput> = {}) => {
      stage.head = createHead(host);
      stage.head.update({ ...HEAD_INPUT, ...input });
      await stage.settle();
    },
  };
  return stage;
}
