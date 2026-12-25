/** e2e/pictures.spec.ts checks that an image stands still, then moves once it is played. */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import PlayableImage from '.';

describe('PlayableImage', () => {
  it('should draw the first frame of an animated image once it is loaded', () => {
    const drawImage = vi.fn();
    // jsdom has no canvas
    const context = { drawImage } as unknown as CanvasRenderingContext2D;
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context);
    render(<PlayableImage alt="A robot" isPlaying={false} src="/robot.gif" />);
    const image = screen.getByRole('img', { name: 'A robot' });

    fireEvent.load(image);

    expect(drawImage).toHaveBeenCalledExactlyOnceWith(image, 0, 0);
  });
});
