/** The engine with fake renderers: jsdom draws nothing. What each renderer draws is checked in a real browser. */
import { act, fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { flat, lastScene, live, setHeadStage } from '../../test/helpers/headStage.ts';
import { setInView } from '../../test/helpers/intersectionObserver.ts';
import { setPageHidden } from '../../test/helpers/pageVisibility.ts';
import { allObserversDisconnected, resize } from '../../test/helpers/resizeObserver.ts';
import { createHead } from './index.ts';
import { createWebglRenderer } from './rendering/webglRenderer.ts';

vi.mock('./rendering/webglRenderer.ts', () => ({ createWebglRenderer: vi.fn<typeof createWebglRenderer>() }));
vi.mock('./rendering/flatRenderer.ts', () => ({ createFlatRenderer: vi.fn() }));

let stage: ReturnType<typeof setHeadStage>;

beforeEach(() => {
  stage = setHeadStage();
});

afterEach(() => {
  stage.head.destroy();
  vi.restoreAllMocks();
});

describe('the first images', () => {
  it('build the head in its place, from the moment the shaders are ready', async () => {
    const started = stage.start();
    stage.frames.play(3);

    expect(stage.host.dataset['activity']).toBeUndefined();

    await started;

    stage.frames.play(1 / 60);

    expect(stage.host.dataset['activity']).toBe('idle');
    expect(lastScene(live).canvas).toStrictEqual({ height: 900, scale: 2, width: 1440 });
    expect(lastScene(live).placement.focus.center.x).toBe(1100);
    expect(lastScene(live).face.absence).toBeGreaterThan(0.9);

    stage.frames.play(2.5);

    expect(lastScene(live).face.absence).toBe(0);
  });

  it('wait for the first update', async () => {
    stage.head = createHead(stage.host);
    await stage.settle();
    stage.frames.play(1);

    expect(live.draw).not.toHaveBeenCalled();
  });

  it('show the head whole when the page was hidden meanwhile', async () => {
    setPageHidden(true);
    await stage.start();
    setPageHidden(false);
    stage.frames.play(1 / 60);

    expect(lastScene(live).face.absence).toBe(0);
  });

  it('wait for a host with a size', async () => {
    vi.spyOn(stage.host, 'clientHeight', 'get').mockReturnValue(0);
    await stage.start();
    stage.frames.play(1);

    expect(live.draw).not.toHaveBeenCalled();

    vi.spyOn(stage.host, 'clientHeight', 'get').mockReturnValue(900);
    resize({ height: 900, width: 1440 });
    stage.frames.play(1 / 60);

    expect(live.draw).toHaveBeenCalledOnce();
  });
});

describe('the pointer', () => {
  it('tightens the filter on the head', async () => {
    await stage.start();
    stage.frames.play(3);
    fireEvent.pointerMove(document.body, { clientX: 1100, clientY: 350, pointerType: 'mouse' });
    stage.frames.play(1);

    expect(lastScene(live).face.filter.coarse).toBeGreaterThan(0.2);
  });
});

describe('a computer without WebGL2', () => {
  it('gets the flat head, which does not move', async () => {
    vi.mocked(createWebglRenderer).mockResolvedValue(null);
    await stage.start({ activity: 'thinking' });
    stage.frames.play(1);

    expect(stage.host.dataset['activity']).toBe('still');
    expect(flat.draw).toHaveBeenCalledOnce();
    expect(lastScene(flat).face.isStill).toBe(true);
    expect(stage.frames.isWaiting()).toBe(false);
  });
});

describe('a graphics context that is lost', () => {
  it('leaves the place to the flat head, and takes it back when it returns', async () => {
    await stage.start();
    stage.frames.play(3);
    const lost = stage.canvas();
    const event = new Event('webglcontextlost', { cancelable: true });
    act(() => {
      lost.dispatchEvent(event);
    });
    stage.frames.play(1);

    expect(event.defaultPrevented).toBe(true); // or the browser would never give it back
    expect(stage.host.dataset['activity']).toBe('still');
    expect(stage.canvas()).not.toBe(lost);
    expect(live.dispose).toHaveBeenCalledOnce();

    lost.dispatchEvent(new Event('webglcontextrestored'));
    await stage.settle();
    stage.frames.play(1 / 60);

    expect(stage.host.dataset['activity']).toBe('idle');
    expect(stage.canvas()).toBe(lost);
    expect(flat.dispose).toHaveBeenCalledOnce();
    expect(lastScene(live).face.absence).toBe(0); // it does not arrive a second time
  });
});

describe('a slow computer', () => {
  it('slows the head down on a frame that comes late, rather than let it jump', async () => {
    await stage.start();
    stage.frames.play(3);
    const before = lastScene(live).face.time;
    stage.frames.wait(0.5);
    stage.frames.play(1 / 60);

    expect(lastScene(live).face.time - before).toBeCloseTo(0.05, 6);
  });

  it('gets fewer pixels, then a head that does not move', async () => {
    await stage.start();
    const play = (count: number) => {
      for (let frame = 0; frame < count; frame++) {
        stage.frames.wait(0.03);
        stage.frames.play(1 / 60);
      }
    };
    play(45 + 1);

    expect(lastScene(live).canvas.scale).toBe(1.75);

    play(45 * 6);

    expect(lastScene(live).canvas.scale).toBe(1);
    expect(lastScene(live).face.isStill).toBe(true);
    expect(stage.frames.isWaiting()).toBe(false);
  });
});

describe('a head that nobody can see', () => {
  it('stops, and goes on from where it was', async () => {
    await stage.start();
    stage.frames.play(3);
    const before = lastScene(live).face.time;
    setPageHidden(true);

    expect(stage.frames.isWaiting()).toBe(false);

    stage.frames.wait(600);
    setPageHidden(false);
    stage.frames.play(1 / 60);

    expect(lastScene(live).face.time - before).toBeCloseTo(1 / 60, 6);

    setInView(stage.host, false);

    expect(stage.frames.isWaiting()).toBe(false);
  });
});

describe('the end', () => {
  it('leaves nothing behind it', async () => {
    await stage.start();
    stage.frames.play(1);
    stage.head.destroy();

    expect(stage.frames.isWaiting()).toBe(false);
    expect(stage.host.childElementCount).toBe(0);
    expect(stage.host.dataset['activity']).toBeUndefined();
    expect(live.dispose).toHaveBeenCalledOnce();
    expect(allObserversDisconnected()).toBe(true);

    const measure = vi.spyOn(stage.host, 'getBoundingClientRect');
    fireEvent.pointerMove(document.body, { pointerType: 'mouse' });

    expect(measure).not.toHaveBeenCalled();
  });

  it('can come before the shaders are ready, and another head after it', async () => {
    createHead(stage.host).destroy();
    await stage.start();
    stage.frames.play(1 / 60);

    expect(live.dispose).toHaveBeenCalledOnce();
    expect(stage.host.dataset['activity']).toBe('idle');
    expect(stage.canvas()).toBeInstanceOf(HTMLCanvasElement);
  });
});
