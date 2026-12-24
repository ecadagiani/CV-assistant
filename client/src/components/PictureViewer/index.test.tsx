import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, assert, describe, expect, it, vi } from 'vitest';

import PictureViewer from './index.tsx';

const PICTURES = ['one', 'two', 'three'].map((name) => ({ alt: `Robot ${name}`, src: `/${name}.png` }));

const shownPicture = () => screen.getByRole('img').getAttribute('alt');
const pressKey = (key: string) => fireEvent.keyDown(screen.getByRole('dialog'), { key });

const START = { clientX: 200, clientY: 200 };

/** Lifts the finger that touched the picture, this many pixels to the right and down of where it started. */
function liftFinger(right: number, down = 0): void {
  fireEvent.touchEnd(screen.getByRole('img'), {
    changedTouches: [{ clientX: START.clientX + right, clientY: START.clientY + down }],
    touches: [],
  });
}

/** Moves a finger over the picture. */
function swipe(right: number, down?: number): void {
  fireEvent.touchStart(screen.getByRole('img'), { touches: [START] });
  liftFinger(right, down);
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
    ['that mostly goes up, the same one', -80, -200, 'Robot two'],
  ])('shows after a swipe %s', (_name, right, down, expected) => {
    renderViewer();

    swipe(right, down);

    expect(shownPicture()).toBe(expected);
  });

  it.each([
    ['on the picture', fireEvent.touchStart],
    ['elsewhere, which the picture learns when a finger moves', fireEvent.touchMove],
  ])('lets two fingers zoom, the second one %s', (_name, tellTwoFingers) => {
    renderViewer();

    fireEvent.touchStart(screen.getByRole('img'), { touches: [START] });
    tellTwoFingers(screen.getByRole('img'), { touches: [START, { clientX: 300, clientY: 20 }] });
    liftFinger(-200);

    expect(shownPicture()).toBe('Robot two');
  });

  it('shows the top of each picture, and leaves the last one where the visitor scrolled it', () => {
    renderViewer();
    const view = screen.getByRole('img').parentElement;
    assert(view);
    view.scrollTop = 500;

    pressKey('ArrowRight');
    expect(view.scrollTop).toBe(0);

    view.scrollTop = 500;
    pressKey('ArrowRight');
    expect(view.scrollTop).toBe(500);
  });

  it('waits in cells for a picture that loads', () => {
    renderViewer();
    const nbCells = () => screen.getByRole('dialog').querySelectorAll('[aria-hidden="true"] > i').length;
    expect(nbCells()).toBe(5);

    fireEvent.load(screen.getByRole('img'));
    expect(nbCells()).toBe(0);
    pressKey('ArrowRight');
    expect(nbCells()).toBe(5);
  });

  it('says that a picture did not load, and what it shows, then tries it again when the visitor comes back to it', () => {
    renderViewer();

    fireEvent.error(screen.getByRole('img'));
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByText('The picture could not be loaded.')).toBeDefined();
    expect(screen.getByText('Robot two')).toBeDefined();

    pressKey('ArrowRight');
    expect(shownPicture()).toBe('Robot three');
    pressKey('ArrowLeft');
    expect(shownPicture()).toBe('Robot two');
  });

  it('keeps an animated picture still, with its name, until the visitor plays it', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    renderViewer({ initialIndex: 0, pictures: [{ alt: 'A robot that dances', src: '/dance.gif' }] });
    const picture = screen.getByRole('img', { name: 'A robot that dances' });
    fireEvent.load(picture);
    expect(getComputedStyle(picture).opacity).toBe('0');

    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(getComputedStyle(picture).opacity).not.toBe('0');

    fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
    expect(getComputedStyle(picture).opacity).toBe('0');
  });

  it('keeps the arrow keys when the button that plays a picture leaves with it', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    renderViewer({ initialIndex: 0, pictures: [{ alt: 'Robot zero', src: '/zero.gif' }, ...PICTURES] });
    fireEvent.load(screen.getByRole('img'));
    screen.getByRole('button', { name: 'Play' }).focus();

    pressKey('ArrowRight');

    expect(shownPicture()).toBe('Robot one');
    expect(document.activeElement).toBe(screen.getByRole('img').parentElement);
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
