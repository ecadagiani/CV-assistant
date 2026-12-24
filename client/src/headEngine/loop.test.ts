import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { startLoop, timeStepOf } from './loop';

describe('timeStepOf', () => {
  it.each([
    { elapsed: 0, step: 0.001 },
    { elapsed: 0.016, step: 0.016 },
    { elapsed: 0.5, step: 0.05 },
  ])('should last $step s for the head when the previous frame is $elapsed s old', ({ elapsed, step }) => {
    expect(timeStepOf(elapsed)).toBe(step);
  });
});

describe('startLoop', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['cancelAnimationFrame', 'performance', 'requestAnimationFrame'] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should play one frame when it is woken twice', () => {
    const onFrame = vi.fn(() => false);
    const loop = startLoop(document.createElement('div'), { onFrame, onHidden: vi.fn() });

    loop.wake();
    loop.wake();
    vi.advanceTimersToNextFrame();

    expect(onFrame).toHaveBeenCalledOnce();
  });

  it('should give the time since the previous frame when the head moves', () => {
    const onFrame = vi.fn(() => true);
    const loop = startLoop(document.createElement('div'), { onFrame, onHidden: vi.fn() });
    loop.wake();

    vi.advanceTimersToNextFrame();
    vi.advanceTimersToNextFrame();

    expect(onFrame).toHaveBeenLastCalledWith(0.016);
  });

  it('should sleep when the head does not move any more', () => {
    const onFrame = vi.fn(() => false);
    const loop = startLoop(document.createElement('div'), { onFrame, onHidden: vi.fn() });
    loop.wake();

    vi.advanceTimersToNextFrame();
    vi.advanceTimersToNextFrame();

    expect(onFrame).toHaveBeenCalledOnce();
  });

  it('should forget the time that it slept when it wakes', () => {
    const onFrame = vi.fn(() => false);
    const loop = startLoop(document.createElement('div'), { onFrame, onHidden: vi.fn() });
    loop.wake();
    vi.advanceTimersToNextFrame();
    vi.advanceTimersByTime(60_000);

    loop.wake();
    vi.advanceTimersToNextFrame();

    expect(onFrame).toHaveBeenLastCalledWith(1 / 60);
  });

  it('should play no frame when the page is hidden', () => {
    const onFrame = vi.fn(() => true);
    startLoop(document.createElement('div'), { onFrame, onHidden: vi.fn() }).wake();

    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    document.dispatchEvent(new Event('visibilitychange'));
    vi.advanceTimersToNextFrame();

    expect(onFrame).not.toHaveBeenCalled();
  });

  it('should play again when the visitor comes back to the page', () => {
    const onFrame = vi.fn(() => true);
    vi.spyOn(document, 'hidden', 'get').mockReturnValueOnce(true).mockReturnValue(false);
    startLoop(document.createElement('div'), { onFrame, onHidden: vi.fn() });

    document.dispatchEvent(new Event('visibilitychange'));
    vi.advanceTimersToNextFrame();

    expect(onFrame).toHaveBeenCalledOnce();
  });

  it('should tell that nobody sees the page when it opens in a hidden tab', () => {
    const onHidden = vi.fn();
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);

    startLoop(document.createElement('div'), { onFrame: vi.fn(() => true), onHidden });

    expect(onHidden).toHaveBeenCalledOnce();
  });

  it('should play no frame when the host is out of the screen', () => {
    const observer = vi.spyOn(globalThis, 'IntersectionObserver');
    const onFrame = vi.fn(() => true);
    startLoop(document.createElement('div'), { onFrame, onHidden: vi.fn() }).wake();
    const [onIntersection] = observer.mock.lastCall ?? [];

    onIntersection?.([{ isIntersecting: false } as IntersectionObserverEntry], new IntersectionObserver(vi.fn()));
    vi.advanceTimersToNextFrame();

    expect(onFrame).not.toHaveBeenCalled();
  });

  it('should play no frame when it is stopped', () => {
    const onFrame = vi.fn(() => true);
    const loop = startLoop(document.createElement('div'), { onFrame, onHidden: vi.fn() });
    loop.wake();

    loop.stop();
    vi.advanceTimersToNextFrame();

    expect(onFrame).not.toHaveBeenCalled();
  });

  it('should not listen to the page any more when it is stopped', () => {
    const onHidden = vi.fn();
    const loop = startLoop(document.createElement('div'), { onFrame: vi.fn(() => true), onHidden });

    loop.stop();
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    document.dispatchEvent(new Event('visibilitychange'));

    expect(onHidden).not.toHaveBeenCalled();
  });
});
