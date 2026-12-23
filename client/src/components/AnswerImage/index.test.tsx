import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { notifyResize, stubResizeObserver } from '../../../test/helpers/resizeObserver.ts';
import i18n from '../../i18n/index.ts';
import AnswerImage from './index.tsx';

const PHOTO = { alt: 'A robot', height: 600, src: '/robot.jpg', width: 1000 };

/** The picture itself: decorative, since the button around it carries its name. */
const picture = (container: HTMLElement) => {
  const image = container.querySelector('img');
  if (!image) throw new Error('The frame has no picture');
  return image;
};
const cells = (container: HTMLElement) => container.querySelector('[aria-hidden="true"]');

afterEach(() => {
  vi.restoreAllMocks();
});

describe('AnswerImage', () => {
  it('keeps the room of the picture from the start, with the cells until it is loaded', () => {
    const { container } = render(<AnswerImage image={PHOTO} />);
    const room = picture(container).parentElement;
    expect(room?.style.aspectRatio).toBe('1000 / 600');
    expect(cells(container)).not.toBeNull();

    fireEvent.load(picture(container));

    expect(cells(container)).toBeNull();
    expect(room?.style.aspectRatio).toBe('1000 / 600');
  });

  it('keeps a room for a picture that comes without its size', () => {
    const { container } = render(<AnswerImage image={{ alt: 'A robot', src: '/robot.jpg' }} />);
    expect(picture(container).parentElement?.style.aspectRatio).toBe('5 / 3');
  });

  it('opens the picture over the page, and closes it', async () => {
    render(<AnswerImage image={PHOTO} />);

    fireEvent.click(screen.getByRole('button', { name: 'A robot, enlarge' }));

    const viewer = screen.getByRole('dialog', { name: 'A robot' });
    expect(within(viewer).getByRole('img').getAttribute('src')).toBe('/robot.jpg');

    fireEvent.click(within(viewer).getByRole('button', { name: 'Close' }));
    await waitFor(() => {
      // hidden: a dialog that is closed and still in the page counts too
      expect(screen.queryByRole('dialog', { hidden: true })).toBeNull();
    });
  });

  it('says that a picture failed, in the same button, which loads it again', () => {
    const { container } = render(<AnswerImage image={PHOTO} />);
    const button = screen.getByRole('button');
    button.focus();
    const failed = picture(container);
    fireEvent.error(failed);

    expect(button.textContent).toBe('The picture could not be loaded.A robotTry again');
    expect(container.querySelector('img')).toBeNull();

    fireEvent.click(button);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(picture(container)).not.toBe(failed);
    expect(cells(container)).not.toBeNull();
    expect(document.activeElement).toBe(button);

    fireEvent.load(picture(container));
    expect(screen.getByRole('button', { name: 'A robot, enlarge' })).toBe(button);
  });

  it('says that it shows the top of a high picture', () => {
    stubResizeObserver();
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(2000);
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(560);
    render(<AnswerImage image={{ ...PHOTO, height: 5000 }} />);
    notifyResize();

    const button = screen.getByRole('button', { name: 'A robot, see the whole picture' });
    expect(button.textContent).toBe('See the whole picture');
  });

  it('speaks French', async () => {
    await act(() => i18n.changeLanguage('fr'));
    const { container } = render(<AnswerImage image={{ ...PHOTO, alt: 'Un robot' }} />);
    expect(screen.getByRole('button', { name: 'Un robot, agrandir' })).toBeDefined();

    fireEvent.error(picture(container));
    expect(screen.getByRole('button').textContent).toBe('L’image n’a pas pu être chargée.Un robotRéessayer');
  });
});

describe('AnswerImage, with an animated picture', () => {
  it('shows its first frame, then plays and stops when the visitor asks', () => {
    const drawImage = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage,
    } as unknown as ReturnType<HTMLCanvasElement['getContext']>);
    const { container } = render(<AnswerImage image={{ ...PHOTO, src: '/robot.GIF?v=2' }} />);
    const image = picture(container);
    const still = container.querySelector('canvas');
    const isMoving = () => getComputedStyle(image).opacity !== '0';
    const isStill = () => still !== null && getComputedStyle(still).visibility === 'visible';

    const play = screen.getByRole<HTMLButtonElement>('button', { name: 'Play' });
    expect(play.disabled).toBe(true);
    fireEvent.load(image);
    expect(drawImage).toHaveBeenCalledExactlyOnceWith(image, 0, 0);
    expect([isMoving(), isStill()]).toStrictEqual([false, true]);

    fireEvent.click(play);
    expect([isMoving(), isStill()]).toStrictEqual([true, false]);

    fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
    expect([isMoving(), isStill()]).toStrictEqual([false, true]);
  });

  it('has nothing to play for the other pictures', () => {
    render(<AnswerImage image={PHOTO} />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });
});
