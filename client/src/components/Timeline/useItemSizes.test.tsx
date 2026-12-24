import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { months } from '../../../test/helpers/careers.ts';
import { matchQueries } from '../../../test/helpers/matchMedia.ts';
import { notifyResize, stubResizeObserver } from '../../../test/helpers/resizeObserver.ts';
import Timeline from './index.tsx';

const EVENTS = [0, 1, 2].map((index) => months(index * 3, 3));

const setHeight = (height: number) => vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(height);

describe('the places of the items', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('follow their heights on the screen, and not on paper, which keeps the order of the screen', () => {
    stubResizeObserver();
    setHeight(60);
    const { container } = render(<Timeline content={{ events: EVENTS }} />);
    const tops = () => [...container.querySelectorAll<HTMLElement>('[data-id]')].map(({ style }) => style.top);
    const before = tops();

    matchQueries('print');
    setHeight(400);
    notifyResize();
    expect(tops()).toStrictEqual(before);

    matchQueries();
    notifyResize();
    expect(tops()).not.toStrictEqual(before);
  });
});
