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
      <p ref={ref}>{isOverflowing ? 'too large' : 'whole'}</p>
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
    expect(screen.getByText('too large')).toBeDefined();

    unmount();
    expect(allObserversDisconnected()).toBe(true);
  });

  it('tells whether the content is wider than the element that scrolls it', () => {
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(400);
    const scrollWidth = vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(401);
    render(<Scrolled />);
    resize({});
    expect(screen.getByText('whole')).toBeDefined();

    scrollWidth.mockReturnValue(480);
    resize({});
    expect(screen.getByText('too large')).toBeDefined();
  });
});
