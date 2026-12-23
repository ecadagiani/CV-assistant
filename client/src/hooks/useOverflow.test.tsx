import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { allObserversDisconnected, resize, stubResizeObserver } from '../../test/helpers/resizeObserver.ts';
import { useOverflow } from './useOverflow.ts';

beforeEach(() => {
  stubResizeObserver();
});

afterEach(() => {
  vi.restoreAllMocks();
});

function Scrolled() {
  const [ref, isOverflowing] = useOverflow();
  return (
    <div>
      <p ref={ref}>{isOverflowing ? 'too high' : 'whole'}</p>
    </div>
  );
}

describe('useOverflow', () => {
  it('tells whether the content is higher than the element that scrolls it, but for the rounding of the browser', () => {
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(600);
    const scrollHeight = vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(601);
    const { unmount } = render(<Scrolled />);
    resize({});
    expect(screen.getByText('whole')).toBeDefined();

    scrollHeight.mockReturnValue(700);
    resize({});
    expect(screen.getByText('too high')).toBeDefined();

    unmount();
    expect(allObserversDisconnected()).toBe(true);
  });
});
