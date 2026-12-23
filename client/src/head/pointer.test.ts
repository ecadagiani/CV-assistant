import { fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Pointer } from './pointer.ts';

import { watchPointer } from './pointer.ts';

const onChange = vi.fn<(pointer: null | Pointer) => void>();
let stop: () => void;

beforeEach(() => {
  vi.useFakeTimers();
  onChange.mockReset();
  const host = document.createElement('div');
  vi.spyOn(host, 'getBoundingClientRect').mockReturnValue(DOMRect.fromRect({ x: 100, y: 20 }));
  stop = watchPointer(host, onChange);
});

afterEach(() => {
  stop();
  vi.useRealTimers();
});

describe('the pointer', () => {
  it('follows the mouse, from the corner of the canvas', () => {
    fireEvent.pointerMove(document.body, { clientX: 150, clientY: 50, pointerType: 'mouse' });

    expect(onChange).toHaveBeenLastCalledWith({ isTouch: false, place: { x: 50, y: 30 } });
  });

  it('forgets the mouse that leaves the page', () => {
    fireEvent(document.documentElement, new PointerEvent('pointerleave', { pointerType: 'mouse' }));

    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('only minds the press of a finger: when it moves, it scrolls', () => {
    fireEvent.pointerMove(document.body, { clientX: 150, clientY: 50, pointerType: 'touch' });
    fireEvent(document.documentElement, new PointerEvent('pointerleave', { pointerType: 'touch' }));

    expect(onChange).not.toHaveBeenCalled();

    fireEvent.pointerDown(document.body, { clientX: 150, clientY: 50, pointerType: 'touch' });

    expect(onChange).toHaveBeenLastCalledWith({ isTouch: true, place: { x: 50, y: 30 } });
  });

  it('forgets a touch after a while, since a finger does not say that it leaves', () => {
    fireEvent.pointerDown(document.body, { pointerType: 'touch' });
    vi.advanceTimersByTime(1500);

    expect(onChange).toHaveBeenCalledOnce();

    vi.advanceTimersByTime(200);

    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('keeps the mouse that comes after a touch', () => {
    fireEvent.pointerDown(document.body, { pointerType: 'touch' });
    fireEvent.pointerMove(document.body, { clientX: 150, clientY: 50, pointerType: 'mouse' });
    vi.runAllTimers();

    expect(onChange).toHaveBeenLastCalledWith({ isTouch: false, place: { x: 50, y: 30 } });
  });

  it('says nothing for the button of the mouse', () => {
    fireEvent.pointerDown(document.body, { pointerType: 'mouse' });

    expect(onChange).not.toHaveBeenCalled();
  });

  it('stops', () => {
    fireEvent.pointerDown(document.body, { pointerType: 'touch' });
    onChange.mockReset();
    stop();
    vi.runAllTimers();
    fireEvent.pointerMove(document.body, { clientX: 150, clientY: 50, pointerType: 'mouse' });

    expect(onChange).not.toHaveBeenCalled();
  });
});
