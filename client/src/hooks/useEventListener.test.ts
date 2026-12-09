import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import useEventListener from './useEventListener.ts';

describe('useEventListener', () => {
  it('calls the latest handler, with one listener, until unmount', () => {
    const element = new EventTarget();
    const addEventListener = vi.spyOn(element, 'addEventListener');
    const first = vi.fn();
    const second = vi.fn();
    const { rerender, unmount } = renderHook(
      ({ handler }) => {
        useEventListener('ping', handler, element);
      },
      { initialProps: { handler: first } },
    );

    rerender({ handler: second });
    element.dispatchEvent(new Event('ping'));

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledOnce();
    expect(addEventListener).toHaveBeenCalledOnce();

    unmount();
    element.dispatchEvent(new Event('ping'));

    expect(second).toHaveBeenCalledOnce();
  });

  it('removes the listener with the options it was added with', () => {
    const element = new EventTarget();
    const handler = vi.fn();
    const options = { capture: true };
    const { unmount } = renderHook(() => {
      useEventListener('ping', handler, element, options);
    });

    unmount();
    element.dispatchEvent(new Event('ping'));

    expect(handler).not.toHaveBeenCalled();
  });
});
