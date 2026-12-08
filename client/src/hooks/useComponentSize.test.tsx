import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { allObserversDisconnected, resize, stubResizeObserver } from '../../test/helpers/resizeObserver.ts';
import { useComponentWidth } from './useComponentSize.ts';

beforeEach(() => {
  stubResizeObserver();
});

function Measured() {
  const [ref, width] = useComponentWidth();
  return <p ref={ref}>{width}</p>;
}

describe('useComponentWidth', () => {
  it('follows the width of the element, and stops observing it on unmount', () => {
    const { unmount } = render(<Measured />);
    resize({ width: 120 });
    expect(screen.getByText('120')).toBeDefined();
    expect(allObserversDisconnected()).toBe(false);

    unmount();

    expect(allObserversDisconnected()).toBe(true);
  });
});
