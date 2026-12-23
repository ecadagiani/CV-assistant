import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import i18n from '../../i18n/index.ts';
import MessageImage from './index.tsx';

const PHOTO = { alt: 'A robot', height: 600, src: '/robot.jpg', width: 1000 };

describe('MessageImage', () => {
  it('keeps the room of the picture until it is loaded', () => {
    render(<MessageImage data={PHOTO} />);
    const { style } = screen.getByRole('button', { name: 'A robot, enlarge' });
    expect(style).toMatchObject({ aspectRatio: '1000 / 600', width: '1000px' });

    fireEvent.load(screen.getByRole('img'));

    expect(style).toMatchObject({ aspectRatio: '', width: '' });
  });

  it('opens the picture over the page, and closes it', async () => {
    render(<MessageImage data={PHOTO} />);

    fireEvent.click(screen.getByRole('button', { name: 'A robot, enlarge' }));

    const viewer = screen.getByRole('dialog', { name: 'A robot' });
    expect(within(viewer).getByRole('img').getAttribute('src')).toBe('/robot.jpg');

    fireEvent.click(within(viewer).getByRole('button', { name: 'Close' }));
    await waitFor(() => {
      // hidden: a dialog that is closed and still in the page counts too
      expect(screen.queryByRole('dialog', { hidden: true })).toBeNull();
    });
  });

  it('says in French what the button does', async () => {
    await act(() => i18n.changeLanguage('fr'));
    render(<MessageImage data={{ ...PHOTO, alt: 'Un robot' }} />);

    expect(screen.getByRole('button', { name: 'Un robot, agrandir' })).toBeDefined();
  });
});
