/** The browser tests (e2e/head*.spec.ts) check what each renderer draws. Here: which one the host shows, and when. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Scene } from './renderer';

import { createFlatRenderer } from './flat';
import { createScreen } from './screen';
import { createWebglRenderer } from './webgl';

vi.mock('./flat', () => ({ createFlatRenderer: vi.fn() }));
vi.mock('./webgl', () => ({ createWebglRenderer: vi.fn() }));

const loseContext = vi.fn();
const isContextLost = vi.fn();

const BLACK = [0, 0, 0] as const;
const WHITE = [1, 1, 1] as const;
/** A head at rest, where nothing moves. */
const STILL: Scene = {
  canvas: { height: 900, scale: 2, width: 1440 },
  dt: 0.016,
  face: {
    absence: 0,
    activity: 'idle',
    filter: { center: { x: 0, y: 0 }, coarse: 0, medium: 0 },
    isMoving: false,
    isStill: true,
    jaw: 0,
    palette: { accent: BLACK, head: BLACK, headShade: BLACK, line: BLACK, room: BLACK, roomShade: BLACK },
    pose: { lift: 0, pitch: 0, roll: 0, yaw: 0 },
    sparkle: 0,
    talking: 0,
    thinking: 0,
    time: 3,
  },
  placement: { head: { center: { x: 1100, y: 420 }, size: 500 }, heightInCells: 48, isMoving: false },
};

describe('createScreen', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    loseContext.mockReset();
    isContextLost.mockReset().mockReturnValue(false);
    const context = { getExtension: () => ({ loseContext }), isContextLost };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as unknown as WebGL2RenderingContext);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('the graphics context', () => {
    it('should be released when the screen is destroyed', () => {
      vi.mocked(createWebglRenderer).mockResolvedValue({ dispose: vi.fn(), draw: vi.fn() });

      createScreen(document.createElement('div'), vi.fn()).destroy();

      expect(loseContext).toHaveBeenCalledOnce();
    });

    it('should leave the host empty when its loss is announced after the end', async () => {
      vi.mocked(createWebglRenderer).mockResolvedValue({ dispose: vi.fn(), draw: vi.fn() });
      const host = document.createElement('div');
      const screen = createScreen(host, vi.fn());
      await vi.runAllTimersAsync();
      const canvas = host.firstElementChild;

      screen.destroy();
      canvas?.dispatchEvent(new Event('webglcontextlost'));

      expect(host.childElementCount).toBe(0);
    });

    it('should be released when a shader is refused', async () => {
      vi.mocked(createWebglRenderer).mockResolvedValue(null);

      createScreen(document.createElement('div'), vi.fn());
      await vi.runAllTimersAsync();

      expect(loseContext).toHaveBeenCalledOnce();
    });

    it('should be kept when its loss is what stopped the shaders', async () => {
      vi.mocked(createWebglRenderer).mockResolvedValue(null);
      isContextLost.mockReturnValue(true);

      createScreen(document.createElement('div'), vi.fn());
      await vi.runAllTimersAsync();

      expect(loseContext).not.toHaveBeenCalled();
    });
  });

  describe('a renderer', () => {
    it('should ask for an image when it is ready', async () => {
      const onChange = vi.fn();
      vi.mocked(createWebglRenderer).mockResolvedValue({ dispose: vi.fn(), draw: vi.fn() });

      createScreen(document.createElement('div'), onChange);
      await vi.runAllTimersAsync();

      expect(onChange).toHaveBeenCalledOnce();
    });

    it('should be disposed of when the screen is destroyed', async () => {
      const dispose = vi.fn();
      vi.mocked(createWebglRenderer).mockResolvedValue({ dispose, draw: vi.fn() });
      const screen = createScreen(document.createElement('div'), vi.fn());
      await vi.runAllTimersAsync();

      screen.destroy();

      expect(dispose).toHaveBeenCalledOnce();
    });

    it('should be disposed of when another one takes its place', async () => {
      const dispose = vi.fn();
      vi.mocked(createWebglRenderer).mockResolvedValue({ dispose, draw: vi.fn() });
      vi.mocked(createFlatRenderer).mockReturnValue({ dispose: vi.fn(), draw: vi.fn() });
      const host = document.createElement('div');
      createScreen(host, vi.fn());
      await vi.runAllTimersAsync();

      host.firstElementChild?.dispatchEvent(new Event('webglcontextlost'));

      expect(dispose).toHaveBeenCalledOnce();
    });
  });

  describe('a head that takes time to build', () => {
    it('should be thrown away when the screen was destroyed meanwhile', async () => {
      const dispose = vi.fn();
      vi.mocked(createWebglRenderer).mockResolvedValue({ dispose, draw: vi.fn() });

      createScreen(document.createElement('div'), vi.fn()).destroy();
      await vi.runAllTimersAsync();

      expect(dispose).toHaveBeenCalledOnce();
    });

    it('should be ignored when a newer one is ready first', async () => {
      const draw = vi.fn();
      vi.mocked(createWebglRenderer).mockReturnValueOnce(
        new Promise((resolve) => {
          setTimeout(resolve, 10, { dispose: vi.fn(), draw: vi.fn() }); // the first build ends last
        }),
      );
      vi.mocked(createWebglRenderer).mockResolvedValueOnce({ dispose: vi.fn(), draw });
      const screen = createScreen(document.createElement('div'), vi.fn());
      const [canvas] = vi.mocked(createWebglRenderer).mock.lastCall ?? [];

      canvas?.dispatchEvent(new Event('webglcontextlost'));
      canvas?.dispatchEvent(new Event('webglcontextrestored')); // starts the second build
      await vi.runAllTimersAsync();
      screen.draw(STILL);

      expect(draw).toHaveBeenCalledOnce();
    });

    it('should be shown when its first build ended with a lost context', async () => {
      vi.mocked(createWebglRenderer).mockResolvedValueOnce(null);
      vi.mocked(createWebglRenderer).mockResolvedValueOnce({ dispose: vi.fn(), draw: vi.fn() });
      const screen = createScreen(document.createElement('div'), vi.fn());
      const [canvas] = vi.mocked(createWebglRenderer).mock.lastCall ?? [];

      canvas?.dispatchEvent(new Event('webglcontextlost'));
      canvas?.dispatchEvent(new Event('webglcontextrestored'));
      await vi.runAllTimersAsync();

      expect(screen.isFlat()).toBe(false);
      expect(loseContext).not.toHaveBeenCalled(); // the second build draws in the same context
    });
  });

  describe('a scene', () => {
    it('should be drawn once when nothing has changed since', async () => {
      const draw = vi.fn();
      vi.mocked(createWebglRenderer).mockResolvedValue({ dispose: vi.fn(), draw });
      const screen = createScreen(document.createElement('div'), vi.fn());
      await vi.runAllTimersAsync();

      screen.draw(STILL);
      screen.draw({ ...STILL, dt: 0.02 });

      expect(draw).toHaveBeenCalledOnce();
    });

    it.each([
      { change: { canvas: { height: 900, scale: 2, width: 1000 } }, name: 'the canvas has another size' },
      { change: { face: { ...STILL.face, isMoving: true } }, name: 'the face moves' },
      { change: { face: { ...STILL.face, isStill: false } }, name: 'the face is no longer still' },
      { change: { face: { ...STILL.face, palette: { ...STILL.face.palette, room: WHITE } } }, name: 'a color changes' },
      { change: { placement: { ...STILL.placement, heightInCells: 50 } }, name: 'the head has more cells' },
    ])('should be drawn again when $name', async ({ change }) => {
      const draw = vi.fn();
      vi.mocked(createWebglRenderer).mockResolvedValue({ dispose: vi.fn(), draw });
      const screen = createScreen(document.createElement('div'), vi.fn());
      await vi.runAllTimersAsync();

      screen.draw(STILL);
      screen.draw({ ...STILL, ...change });

      expect(draw).toHaveBeenCalledTimes(2);
    });

    it('should be drawn again when the host has a new canvas', async () => {
      const draw = vi.fn();
      vi.mocked(createWebglRenderer).mockResolvedValue({ dispose: vi.fn(), draw: vi.fn() });
      vi.mocked(createFlatRenderer).mockReturnValue({ dispose: vi.fn(), draw });
      const host = document.createElement('div');
      const screen = createScreen(host, vi.fn());
      await vi.runAllTimersAsync();
      screen.draw(STILL);

      host.firstElementChild?.dispatchEvent(new Event('webglcontextlost'));
      screen.draw(STILL);

      expect(draw).toHaveBeenCalledOnce();
    });
  });
});
