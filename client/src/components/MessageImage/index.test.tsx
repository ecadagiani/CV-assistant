import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { resize, stubResizeObserver } from '../../../test/helpers/resizeObserver.ts';
import { renderWithStore } from '../../../test/helpers/store.tsx';
import MessageImage from './index.tsx';

beforeEach(() => {
  stubResizeObserver();
});

/** The bubble that holds the image, sized as the skeleton until the image loads. */
const bubble = () => screen.getByRole('img').parentElement;

describe('MessageImage', () => {
  it('sizes the skeleton as the image, scaled down to the width of the row', () => {
    renderWithStore(
      <MessageImage data={{ alt: 'A photo', height: 600, src: '/photo.jpg', width: 1000 }} date={new Date()} />,
    );
    expect(bubble()?.style).toMatchObject({ height: '600px', width: '1000px' });

    resize({ width: 500 });
    expect(bubble()?.style).toMatchObject({ height: '300px', width: '500px' });

    resize({ width: 2000 });
    expect(bubble()?.style).toMatchObject({ height: '600px', width: '1000px' });
  });
});
