import { act, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { observeSizes } from 'src/utils/observeSizes';

import Timeline from '.';
import { matchQueries } from '../../../test/helpers/matchMedia';

vi.mock('src/utils/observeSizes');

const JOB = {
  end: '2013-03-01T00:00:00.000Z',
  id: 'job',
  start: '2013-01-01T00:00:00.000Z',
  text: 'Built robots.',
  title: 'Acme Robotics',
};

describe('useItemSizes', () => {
  it('should keep the places of the screen when the page is printed', () => {
    const cardHeight = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(60);
    const { container } = render(<Timeline content={{ events: [JOB] }} />);
    const list = container.querySelector('ol');
    const heightOnScreen = list?.style.height;

    matchQueries('print');
    cardHeight.mockReturnValue(400);
    act(() => vi.mocked(observeSizes).mock.lastCall?.[1]());

    expect(list?.style.height).toBe(heightOnScreen);
  });
});
