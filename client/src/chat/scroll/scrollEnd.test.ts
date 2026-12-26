import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { listenToScrollEnd } from './scrollEnd';

describe('listenToScrollEnd, in a browser that has the scrollend event', () => {
  beforeEach(() => {
    window.onscrollend = null;
  });

  it('should tell the end when the browser does', () => {
    const list = document.createElement('div');
    const onEnd = vi.fn();
    listenToScrollEnd(list, onEnd, new AbortController().signal);

    list.dispatchEvent(new Event('scrollend'));

    expect(onEnd).toHaveBeenCalledOnce();
  });
});

describe('listenToScrollEnd, in Safari before 26.2', () => {
  beforeEach(() => {
    Reflect.deleteProperty(window, 'onscrollend');
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should wait when the list moved 99 ms ago', () => {
    const list = document.createElement('div');
    const onEnd = vi.fn();
    listenToScrollEnd(list, onEnd, new AbortController().signal);

    list.dispatchEvent(new Event('scroll'));
    vi.advanceTimersByTime(99);

    expect(onEnd).not.toHaveBeenCalled();
  });

  it('should tell the end once when the list has been still for 100 ms', () => {
    const list = document.createElement('div');
    const onEnd = vi.fn();
    listenToScrollEnd(list, onEnd, new AbortController().signal);

    list.dispatchEvent(new Event('scroll'));
    vi.advanceTimersByTime(90);
    list.dispatchEvent(new Event('scroll'));
    vi.advanceTimersByTime(100);

    expect(onEnd).toHaveBeenCalledOnce();
  });

  it('should tell nothing when the list leaves the page during a scroll', () => {
    const list = document.createElement('div');
    const onEnd = vi.fn();
    const listeners = new AbortController();
    listenToScrollEnd(list, onEnd, listeners.signal);

    list.dispatchEvent(new Event('scroll'));
    listeners.abort();
    vi.advanceTimersByTime(100);

    expect(onEnd).not.toHaveBeenCalled();
  });
});
