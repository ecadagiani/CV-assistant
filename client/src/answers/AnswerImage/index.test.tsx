/** What a visitor reads around a picture. How it fills its frame, and its animation, are in e2e/pictures.spec.ts. */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { observeSizes } from 'src/utils/observeSizes';

import AnswerImage from '.';

vi.mock('src/utils/observeSizes');

const PHOTO = { alt: 'A robot', height: 600, src: '/robot.jpg', width: 1000 };

describe('AnswerImage', () => {
  it.each([
    { image: PHOTO, ratio: '1000 / 600', when: 'comes with its size' },
    { image: { alt: 'A robot', src: '/robot.jpg' }, ratio: '5 / 3', when: 'comes without its size' },
  ])('should reserve a space of $ratio while it loads when the picture $when', ({ image, ratio }) => {
    const { container } = render(<AnswerImage image={image} />);

    expect(container.querySelector('img')?.parentElement?.style.aspectRatio).toBe(ratio);
  });

  it('should wait in cells while the picture loads', () => {
    const { container } = render(<AnswerImage image={PHOTO} />);

    expect(container.querySelectorAll('[aria-hidden] > i')).toHaveLength(5);
  });

  it('should drop the cells once the picture is loaded', () => {
    const { container } = render(<AnswerImage image={PHOTO} />);

    fireEvent.load(container.querySelector('img') ?? container);

    expect(container.querySelector('[aria-hidden] > i')).toBeNull();
  });

  it('should open the picture over the page when it is pressed', () => {
    render(<AnswerImage image={PHOTO} />);

    fireEvent.click(screen.getByRole('button', { name: 'A robot, enlarge' }));

    expect(screen.getByRole('dialog', { name: 'A robot' })).toBeDefined();
  });

  it('should say that it only shows the top when the picture is too tall for its frame', () => {
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(560);
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(2000);
    render(<AnswerImage image={PHOTO} />);

    act(() => vi.mocked(observeSizes).mock.lastCall?.[1]());

    const button = screen.getByRole('button', { name: 'A robot, see the whole picture' });
    expect(button.textContent).toBe('See the whole picture');
  });

  it('should say that the picture failed, and what it shows', () => {
    const { container } = render(<AnswerImage image={PHOTO} />);

    fireEvent.error(container.querySelector('img') ?? container);

    expect(screen.getByRole('button').textContent).toBe('The picture could not be loaded.A robotTry again');
  });

  it('should load the picture again, rather than open it, when it is pressed after a failure', () => {
    const { container } = render(<AnswerImage image={PHOTO} />);
    fireEvent.error(container.querySelector('img') ?? container);

    fireEvent.click(screen.getByRole('button'));

    expect(container.querySelector('img')).not.toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('should keep the focus on the same button when the picture fails', () => {
    const { container } = render(<AnswerImage image={PHOTO} />);
    const button = screen.getByRole('button');
    button.focus();

    fireEvent.error(container.querySelector('img') ?? container);

    expect(document.activeElement).toBe(button);
  });

  it('should not play an animated picture before it is loaded', () => {
    render(<AnswerImage image={{ ...PHOTO, src: '/robot.gif' }} />);

    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Play' }).disabled).toBe(true);
  });

  it('should have nothing to play when the picture is not animated', () => {
    render(<AnswerImage image={PHOTO} />);

    expect(screen.queryByRole('button', { name: 'Play' })).toBeNull();
  });
});
