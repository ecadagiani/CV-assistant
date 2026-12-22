import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { allObserversDisconnected, resize, stubResizeObserver } from '../../test/helpers/resizeObserver.ts';
import { useComponentHeight } from './useComponentSize.ts';

beforeEach(() => {
  stubResizeObserver();
});

function Measured() {
  const [ref, height] = useComponentHeight();
  return <p ref={ref}>{height}</p>;
}

describe('useComponentHeight', () => {
  it('follows the height of the element, and stops observing it on unmount', () => {
    const { unmount } = render(<Measured />);
    resize({ height: 120 });
    expect(screen.getByText('120')).toBeDefined();
    expect(allObserversDisconnected()).toBe(false);

    unmount();

    expect(allObserversDisconnected()).toBe(true);
  });
});
