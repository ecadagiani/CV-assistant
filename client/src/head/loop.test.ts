import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Loop } from './loop.ts';

import { stubAnimationFrames } from '../../test/helpers/animationFrames.ts';
import { setInView } from '../../test/helpers/intersectionObserver.ts';
import { setPageHidden } from '../../test/helpers/pageVisibility.ts';
import { startLoop } from './loop.ts';

let frames: ReturnType<typeof stubAnimationFrames>;
let host: HTMLElement;
let loop: Loop;
const onFrame = vi.fn<(elapsed: number) => boolean>();
const onHidden = vi.fn<() => void>();

beforeEach(() => {
  frames = stubAnimationFrames();
  host = document.createElement('div');
  onFrame.mockReset().mockReturnValue(true);
  onHidden.mockReset();
  loop = startLoop(host, { onFrame, onHidden });
});

afterEach(() => {
  loop.stop();
  vi.restoreAllMocks();
});

describe('the loop', () => {
  it('sleeps until something wakes it', () => {
    expect(frames.isWaiting()).toBe(false);

    loop.wake();
    loop.wake();
    frames.play(1 / 60);

    expect(onFrame).toHaveBeenCalledOnce();
  });

  it('gives the time since the previous frame', () => {
    loop.wake();
    frames.play(1 / 60);
    frames.wait(0.1);
    frames.play(1 / 60);

    expect(onFrame.mock.calls.map(([elapsed]) => Number(elapsed.toFixed(3)))).toStrictEqual([0.017, 0.117]);
  });

  it('goes back to sleep when nothing moves, and forgets the time that it slept', () => {
    onFrame.mockReturnValue(false);
    loop.wake();
    frames.play(1);

    expect(onFrame).toHaveBeenCalledOnce();

    loop.wake();
    frames.play(1 / 60);

    expect(onFrame).toHaveBeenLastCalledWith(1 / 60);
  });

  it('stops while the page is hidden, and says so', () => {
    loop.wake();
    frames.play(1);
    setPageHidden(true);

    expect(frames.isWaiting()).toBe(false);
    expect(onHidden).toHaveBeenCalledOnce();

    loop.wake();
    frames.wait(60);

    expect(frames.isWaiting()).toBe(false);

    setPageHidden(false);
    frames.play(1 / 60);

    expect(onFrame).toHaveBeenLastCalledWith(1 / 60);
  });

  it('says that the page is hidden from the start', () => {
    setPageHidden(true);
    onHidden.mockReset();
    startLoop(host, { onFrame, onHidden }).stop();

    expect(onHidden).toHaveBeenCalledOnce();
  });

  it('stops while the host is out of the screen', () => {
    loop.wake();
    setInView(host, false);

    expect(frames.isWaiting()).toBe(false);

    setInView(host, true);

    expect(frames.isWaiting()).toBe(true);
  });

  it('leaves nothing behind it', () => {
    loop.wake();
    loop.stop();

    expect(frames.isWaiting()).toBe(false);

    setPageHidden(true);
    setPageHidden(false);
    setInView(host, true);

    expect(frames.isWaiting()).toBe(false);
    expect(onHidden).not.toHaveBeenCalled();
  });
});
