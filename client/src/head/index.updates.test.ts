/** What the page says to the engine, and the images that it leads to. */
import { act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { createFlatRenderer } from './rendering/flatRenderer.ts';
import type { createWebglRenderer } from './rendering/webglRenderer.ts';

import { HEAD_INPUT, plainPalette } from '../../test/helpers/headInput.ts';
import { flat, lastScene, live, setHeadStage } from '../../test/helpers/headStage.ts';
import { resize } from '../../test/helpers/resizeObserver.ts';

vi.mock('./rendering/webglRenderer.ts', () => ({ createWebglRenderer: vi.fn<typeof createWebglRenderer>() }));
vi.mock('./rendering/flatRenderer.ts', () => ({ createFlatRenderer: vi.fn<typeof createFlatRenderer>() }));

let stage: ReturnType<typeof setHeadStage>;

beforeEach(() => {
  stage = setHeadStage();
});

afterEach(() => {
  stage.head.destroy();
  vi.restoreAllMocks();
});

describe('the updates', () => {
  it('ask for no frame when they change nothing', async () => {
    await stage.start({ isCalm: true });
    stage.frames.play(1);
    stage.head.update(structuredClone({ ...HEAD_INPUT, isCalm: true }));

    expect(stage.frames.isWaiting()).toBe(false);
  });

  it.each([
    { input: { isCalm: true }, state: 'calm' },
    { input: { places: { ...HEAD_INPUT.places, slot: null } }, state: 'out of sight' },
  ])('are heard by a head that is $state, without a new image', async ({ input }) => {
    await stage.start();
    stage.frames.play(3);
    stage.head.update({ ...HEAD_INPUT, ...input });
    stage.frames.play(3);
    live.draw.mockClear();
    for (let i = 0; i < 60; i++) {
      stage.head.update({
        ...HEAD_INPUT,
        ...input,
        activity: 'reading',
        speech: { id: 'a', isGreeting: false, text: 'a'.repeat(i) },
      });
      stage.frames.play(1 / 60);
    }

    expect(live.draw).not.toHaveBeenCalled();
    expect(stage.host.dataset['activity']).toBe('reading');
  });

  it('draw a calm head again when its image changes', async () => {
    const calm = { ...HEAD_INPUT, isCalm: true };
    const white = { ...calm, palette: plainPalette('#ffffff') };
    const slot = { canvasWidth: 1440, height: 600, width: 500, x: 0, y: 150 };
    await stage.start(calm);
    stage.frames.play(1);
    const changes = [
      () => {
        stage.head.update(white);
      },
      () => {
        stage.head.update({ ...white, places: { ...white.places, slot } });
      },
      () => {
        vi.spyOn(stage.host, 'clientWidth', 'get').mockReturnValue(1000);
        resize({ height: 900, width: 1000 });
      },
    ];
    for (const change of changes) {
      live.draw.mockClear();
      change();
      stage.frames.play(1);

      expect(live.draw).toHaveBeenCalledOnce();
    }
  });

  it('put the head together when it becomes calm, after it came apart without a connection', async () => {
    await stage.start({ activity: 'off' });
    stage.frames.play(5);

    expect(stage.frames.isWaiting()).toBe(false);
    expect(lastScene(live).face.absence).toBe(1);

    live.draw.mockClear();
    stage.head.update({ ...HEAD_INPUT, activity: 'off', isCalm: true });
    stage.frames.play(1);

    expect(live.draw).toHaveBeenCalledOnce();
    expect(lastScene(live).face.absence).toBe(0);
  });

  it('say when the head speaks', async () => {
    await stage.start({ isCalm: false });
    stage.frames.play(3);
    stage.head.update({
      ...HEAD_INPUT,
      activity: 'reading',
      speech: { id: 'a', isGreeting: false, text: 'A few words to say.' },
    });
    stage.frames.play(0.2);

    expect(stage.host.dataset['activity']).toBe('speaking');

    stage.frames.play(4);

    expect(stage.host.dataset['activity']).toBe('reading');
  });

  it('put the head to sleep when it has no place, once it has left', async () => {
    await stage.start();
    stage.frames.play(3);
    stage.head.update({ ...HEAD_INPUT, places: { ...HEAD_INPUT.places, slot: null } });
    stage.frames.play(5);

    expect(stage.frames.isWaiting()).toBe(false);
    expect(lastScene(live).placement.focus.center.y).toBeLessThan(0);
  });

  it('draw a calm head on each new canvas', async () => {
    await stage.start({ isCalm: true });
    stage.frames.play(1);
    const lost = stage.canvas();
    act(() => {
      lost.dispatchEvent(new Event('webglcontextlost'));
    });
    stage.frames.play(1);

    expect(flat.draw).toHaveBeenCalledOnce();

    live.draw.mockClear();
    lost.dispatchEvent(new Event('webglcontextrestored'));
    await stage.settle();
    stage.frames.play(1);

    expect(live.draw).toHaveBeenCalledOnce();
  });
});
