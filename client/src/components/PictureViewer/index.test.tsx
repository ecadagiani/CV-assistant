import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import PictureViewer from './index.tsx';

const PICTURES = ['one', 'two', 'three'].map((name) => ({ alt: `Robot ${name}`, src: `/${name}.png` }));

const shownPicture = () => screen.getByRole('img').getAttribute('alt');
const pressKey = (key: string) => fireEvent.keyDown(screen.getByRole('dialog'), { key });

/** Moves a finger over the picture, by this many pixels to the right and down. */
function swipe(right: number, down = 0): void {
  fireEvent.touchStart(screen.getByRole('img'), { touches: [{ clientX: 200, clientY: 200 }] });
  fireEvent.touchEnd(screen.getByRole('img'), {
    changedTouches: [{ clientX: 200 + right, clientY: 200 + down }],
    touches: [],
  });
}

function renderViewer({ initialIndex = 1, pictures = PICTURES } = {}) {
  render(<PictureViewer initialIndex={initialIndex} onClose={vi.fn()} pictures={pictures} title="Robots" />);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('PictureViewer', () => {
  it('opens on the picture that was pressed, with its place among the others', () => {
    renderViewer();

    expect(screen.getByRole('dialog', { name: 'Robots' })).toBeDefined();
    expect(shownPicture()).toBe('Robot two');
    expect(screen.getByText('2/3')).toBeDefined();
  });

  it('goes to the next and to the previous picture with its buttons and with the arrow keys', () => {
    renderViewer();

    fireEvent.click(screen.getByRole('button', { name: 'Next picture' }));
    expect(shownPicture()).toBe('Robot three');
    fireEvent.click(screen.getByRole('button', { name: 'Previous picture' }));
    expect(shownPicture()).toBe('Robot two');

    pressKey('ArrowRight');
    expect(shownPicture()).toBe('Robot three');
    pressKey('ArrowLeft');
    pressKey('ArrowLeft');
    expect(shownPicture()).toBe('Robot one');
  });

  it('stops at both ends, where the button is dimmed and keeps the focus', () => {
    renderViewer({ initialIndex: 0 });
    const previous = screen.getByRole('button', { name: 'Previous picture' });
    expect(previous.getAttribute('aria-disabled')).toBe('true');
    expect(previous).toHaveProperty('disabled', false);

    fireEvent.click(previous);
    pressKey('ArrowLeft');
    expect(shownPicture()).toBe('Robot one');

    for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight']) pressKey(key);
    expect(shownPicture()).toBe('Robot three');
    expect(screen.getByRole('button', { name: 'Next picture' }).getAttribute('aria-disabled')).toBe('true');
  });

  it.each([
    ['to the left, the next one', -57, 0, 'Robot three'],
    ['to the right, the previous one', 57, 0, 'Robot one'],
    ['too short, the same one', -56, 0, 'Robot two'],
    ['that mostly goes down, the same one', -80, 200, 'Robot two'],
  ])('shows after a swipe %s', (_name, right, down, expected) => {
    renderViewer();

    swipe(right, down);

    expect(shownPicture()).toBe(expected);
  });

  it('lets a finger move around a zoomed picture', () => {
    vi.stubGlobal('visualViewport', { scale: 2 });
    renderViewer();

    swipe(-200);

    expect(shownPicture()).toBe('Robot two');
  });

  it('shows neither buttons nor a place for a picture alone', () => {
    renderViewer({ initialIndex: 0, pictures: PICTURES.slice(0, 1) });

    expect(screen.getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toStrictEqual(['Close']);
    expect(screen.queryByText('1/1')).toBeNull();
  });
});
