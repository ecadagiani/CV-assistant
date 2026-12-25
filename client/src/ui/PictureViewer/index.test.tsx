/** What the browser does by itself, the focus, Escape and the scroll, is in e2e/pictureViewer.spec.ts. */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import PictureViewer from '.';

const PICTURES = [
  { alt: 'Robot one', src: '/one.png' },
  { alt: 'Robot two', src: '/two.png' },
  { alt: 'Robot three', src: '/three.png' },
];

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('PictureViewer', () => {
  it('should open on the picture that was pressed', () => {
    render(<PictureViewer initialIndex={1} onClose={vi.fn()} pictures={PICTURES} title="Robots" />);

    expect(screen.getByRole('img', { name: 'Robot two' })).toBeDefined();
  });

  it('should give the position of the picture among the others', () => {
    render(<PictureViewer initialIndex={1} onClose={vi.fn()} pictures={PICTURES} title="Robots" />);

    expect(screen.getByText('2/3')).toBeDefined();
  });

  it('should show the next picture when its button is pressed', () => {
    render(<PictureViewer initialIndex={1} onClose={vi.fn()} pictures={PICTURES} title="Robots" />);

    fireEvent.click(screen.getByRole('button', { name: 'Next picture' }));

    expect(screen.getByRole('img', { name: 'Robot three' })).toBeDefined();
  });

  it('should show the previous picture when its button is pressed', () => {
    render(<PictureViewer initialIndex={1} onClose={vi.fn()} pictures={PICTURES} title="Robots" />);

    fireEvent.click(screen.getByRole('button', { name: 'Previous picture' }));

    expect(screen.getByRole('img', { name: 'Robot one' })).toBeDefined();
  });

  it.each([
    { key: 'ArrowLeft', name: 'Robot one' },
    { key: 'ArrowRight', name: 'Robot three' },
  ])('should show $name when $key is pressed', ({ key, name }) => {
    render(<PictureViewer initialIndex={1} onClose={vi.fn()} pictures={PICTURES} title="Robots" />);

    fireEvent.keyDown(screen.getByRole('dialog'), { key });

    expect(screen.getByRole('img', { name })).toBeDefined();
  });

  it.each([
    { initialIndex: 0, name: 'Previous picture', picture: 'Robot one' },
    { initialIndex: 2, name: 'Next picture', picture: 'Robot three' },
  ])('should stay on $picture when "$name" is pressed at the end', ({ initialIndex, name, picture }) => {
    render(<PictureViewer initialIndex={initialIndex} onClose={vi.fn()} pictures={PICTURES} title="Robots" />);

    fireEvent.click(screen.getByRole('button', { name }));

    expect(screen.getByRole('img', { name: picture })).toBeDefined();
  });

  it('should dim the button at the end without disabling it, which would lose the focus', () => {
    render(<PictureViewer initialIndex={0} onClose={vi.fn()} pictures={PICTURES} title="Robots" />);

    const previous = screen.getByRole<HTMLButtonElement>('button', { name: 'Previous picture' });
    expect(previous.ariaDisabled).toBe('true');
    expect(previous.disabled).toBe(false);
  });

  it('should have neither step buttons nor a position when the picture is alone', () => {
    render(<PictureViewer initialIndex={0} onClose={vi.fn()} pictures={PICTURES.slice(0, 1)} title="Robots" />);

    expect(screen.getAllByRole('button').map(({ ariaLabel }) => ariaLabel)).toStrictEqual(['Close']);
    expect(screen.queryByText('1/1')).toBeNull();
  });

  it.each([
    { name: 'Robot three', way: 'to the left', x: 100, y: 200 },
    { name: 'Robot one', way: 'to the right', x: 300, y: 200 },
    { name: 'Robot two', way: 'mostly down', x: 100, y: 400 },
    { name: 'Robot two', way: 'mostly up', x: 100, y: 0 },
  ])('should show $name when a finger goes $way', ({ name, x, y }) => {
    render(<PictureViewer initialIndex={1} onClose={vi.fn()} pictures={PICTURES} title="Robots" />);

    fireEvent.touchStart(screen.getByRole('img'), { touches: [{ clientX: 200, clientY: 200 }] });
    fireEvent.touchEnd(screen.getByRole('img'), { changedTouches: [{ clientX: x, clientY: y }], touches: [] });

    expect(screen.getByRole('img', { name })).toBeDefined();
  });

  it('should let two fingers zoom the picture', () => {
    render(<PictureViewer initialIndex={1} onClose={vi.fn()} pictures={PICTURES} title="Robots" />);
    const [first, second] = [
      { clientX: 200, clientY: 200 },
      { clientX: 300, clientY: 200 },
    ];

    fireEvent.touchStart(screen.getByRole('img'), { touches: [first] });
    fireEvent.touchStart(screen.getByRole('img'), { touches: [first, second] });
    fireEvent.touchEnd(screen.getByRole('img'), { changedTouches: [{ clientX: 100, clientY: 200 }], touches: [] });

    expect(screen.getByRole('img', { name: 'Robot two' })).toBeDefined();
  });

  it('should let two fingers zoom when the second one is put down outside the picture', () => {
    render(<PictureViewer initialIndex={1} onClose={vi.fn()} pictures={PICTURES} title="Robots" />);
    const [first, second] = [
      { clientX: 200, clientY: 200 },
      { clientX: 300, clientY: 20 },
    ];

    fireEvent.touchStart(screen.getByRole('img'), { touches: [first] });
    fireEvent.touchMove(screen.getByRole('img'), { touches: [first, second] });
    fireEvent.touchEnd(screen.getByRole('img'), { changedTouches: [{ clientX: 100, clientY: 200 }], touches: [] });

    expect(screen.getByRole('img', { name: 'Robot two' })).toBeDefined();
  });

  it('should let a finger move around the picture when the page is zoomed', () => {
    vi.stubGlobal('visualViewport', { scale: 2 });
    render(<PictureViewer initialIndex={1} onClose={vi.fn()} pictures={PICTURES} title="Robots" />);

    fireEvent.touchStart(screen.getByRole('img'), { touches: [{ clientX: 200, clientY: 200 }] });
    fireEvent.touchEnd(screen.getByRole('img'), { changedTouches: [{ clientX: 100, clientY: 200 }], touches: [] });

    expect(screen.getByRole('img', { name: 'Robot two' })).toBeDefined();
  });

  it('should show the top of the next picture when the visitor had scrolled this one', () => {
    render(<PictureViewer initialIndex={1} onClose={vi.fn()} pictures={PICTURES} title="Robots" />);
    const view = screen.getByRole('img').parentElement ?? document.body;
    view.scrollTop = 500;

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'ArrowRight' });

    expect(view.scrollTop).toBe(0);
  });

  it('should leave the last picture where the visitor scrolled it', () => {
    render(<PictureViewer initialIndex={2} onClose={vi.fn()} pictures={PICTURES} title="Robots" />);
    const view = screen.getByRole('img').parentElement ?? document.body;
    view.scrollTop = 500;

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'ArrowRight' });

    expect(view.scrollTop).toBe(500);
  });

  it('should show the waiting cells while the picture loads', () => {
    render(<PictureViewer initialIndex={1} onClose={vi.fn()} pictures={PICTURES} title="Robots" />);

    expect(screen.getByRole('dialog').querySelectorAll('[aria-hidden] > i')).toHaveLength(5);
  });

  it('should remove the waiting cells once the picture is loaded', () => {
    render(<PictureViewer initialIndex={1} onClose={vi.fn()} pictures={PICTURES} title="Robots" />);

    fireEvent.load(screen.getByRole('img'));

    expect(screen.getByRole('dialog').querySelector('[aria-hidden] > i')).toBeNull();
  });

  it('should say that the picture did not load, and what it shows', () => {
    render(<PictureViewer initialIndex={1} onClose={vi.fn()} pictures={PICTURES} title="Robots" />);

    fireEvent.error(screen.getByRole('img'));

    expect(screen.getByText('The picture could not be loaded.').nextElementSibling?.textContent).toBe('Robot two');
  });

  it('should try a picture again when the visitor comes back to it after a failure', () => {
    render(<PictureViewer initialIndex={1} onClose={vi.fn()} pictures={PICTURES} title="Robots" />);
    fireEvent.error(screen.getByRole('img'));
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'ArrowRight' });

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'ArrowLeft' });

    expect(screen.getByRole('img', { name: 'Robot two' })).toBeDefined();
  });

  it('should keep the focus, and so the arrow keys, when the play button goes away with its picture', () => {
    const pictures = [{ alt: 'Robot zero', src: '/zero.gif' }, ...PICTURES];
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    render(<PictureViewer initialIndex={0} onClose={vi.fn()} pictures={pictures} title="Robots" />);
    fireEvent.load(screen.getByRole('img'));
    act(() => {
      screen.getByRole('button', { name: 'Play' }).focus();
    });

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'ArrowRight' });

    expect(document.activeElement).toBe(screen.getByRole('img').parentElement);
  });
});
