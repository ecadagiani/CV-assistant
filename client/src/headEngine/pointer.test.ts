import { fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';

import { watchPointer } from './pointer';

describe('watchPointer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should report the place of the mouse on the canvas when it moves over the page', () => {
    const host = document.createElement('div');
    vi.spyOn(host, 'getBoundingClientRect').mockReturnValue(DOMRect.fromRect({ x: 100, y: 20 }));
    const onChange = vi.fn();
    onTestFinished(watchPointer(host, onChange));

    fireEvent.pointerMove(document.body, { clientX: 150, clientY: 50, pointerType: 'mouse' });

    expect(onChange).toHaveBeenLastCalledWith({ isTouch: false, place: { x: 50, y: 30 } });
  });

  it('should report nothing to follow when the mouse leaves the page', () => {
    const onChange = vi.fn();
    onTestFinished(watchPointer(document.createElement('div'), onChange));

    fireEvent(document.documentElement, new PointerEvent('pointerleave', { pointerType: 'mouse' }));

    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('should report the place of a finger when it presses the page', () => {
    const onChange = vi.fn();
    onTestFinished(watchPointer(document.createElement('div'), onChange));

    fireEvent.pointerDown(document.body, { clientX: 150, clientY: 50, pointerType: 'touch' });

    expect(onChange).toHaveBeenLastCalledWith({ isTouch: true, place: { x: 150, y: 50 } });
  });

  it('should ignore a finger when it moves to scroll the page', () => {
    const onChange = vi.fn();
    onTestFinished(watchPointer(document.createElement('div'), onChange));

    fireEvent.pointerMove(document.body, { clientX: 150, clientY: 50, pointerType: 'touch' });

    expect(onChange).not.toHaveBeenCalled();
  });

  it('should ignore the button of the mouse when it is pressed', () => {
    const onChange = vi.fn();
    onTestFinished(watchPointer(document.createElement('div'), onChange));

    fireEvent.pointerDown(document.body, { pointerType: 'mouse' });

    expect(onChange).not.toHaveBeenCalled();
  });

  it('should keep the press of a finger when it leaves the screen', () => {
    const onChange = vi.fn();
    onTestFinished(watchPointer(document.createElement('div'), onChange));
    fireEvent.pointerDown(document.body, { clientX: 150, clientY: 50, pointerType: 'touch' });

    fireEvent(document.documentElement, new PointerEvent('pointerleave', { pointerType: 'touch' }));

    expect(onChange).toHaveBeenLastCalledWith({ isTouch: true, place: { x: 150, y: 50 } });
  });

  it('should forget the press of a finger when 1.6 seconds have passed', () => {
    const onChange = vi.fn();
    onTestFinished(watchPointer(document.createElement('div'), onChange));
    fireEvent.pointerDown(document.body, { pointerType: 'touch' });

    vi.advanceTimersByTime(1600);

    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('should keep the mouse when it comes after the press of a finger', () => {
    const onChange = vi.fn();
    onTestFinished(watchPointer(document.createElement('div'), onChange));
    fireEvent.pointerDown(document.body, { pointerType: 'touch' });

    fireEvent.pointerMove(document.body, { clientX: 150, clientY: 50, pointerType: 'mouse' });
    vi.advanceTimersByTime(1600);

    expect(onChange).toHaveBeenLastCalledWith({ isTouch: false, place: { x: 150, y: 50 } });
  });

  it('should report nothing more when it is stopped', () => {
    const onChange = vi.fn();
    const stop = watchPointer(document.createElement('div'), onChange);

    stop();
    fireEvent.pointerMove(document.body, { clientX: 150, clientY: 50, pointerType: 'mouse' });

    expect(onChange).not.toHaveBeenCalled();
  });
});
