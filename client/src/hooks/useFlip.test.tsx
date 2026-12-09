/** useFlip slides the children of a list to their new place. jsdom has no layout: each child is 50px under the one before. */
import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useFlip } from './useFlip.ts';

const ROW_HEIGHT = 50;
/** How far from its place a child is shown, while a slide runs on it. */
const slideOffsets = new Map<Element, number>();
let listTop = 0;
let listWidth = 300;
let isMotionReduced = false;
const animate = vi.fn(function animate(this: Element) {
  return {
    cancel: () => {
      slideOffsets.delete(this);
    },
  };
});

function List({ ids }: { ids: string[] }) {
  const listRef = useFlip<HTMLUListElement>(ids.join(''));
  return (
    <ul ref={listRef}>
      {ids.map((id) => (
        <li data-flip-id={id} key={id}>
          {id}
        </li>
      ))}
    </ul>
  );
}

function slideOf(id: string): unknown {
  const call = animate.mock.contexts.findIndex((child) => child.textContent === id);
  return animate.mock.calls[call];
}

beforeEach(() => {
  listTop = 0;
  listWidth = 300;
  isMotionReduced = false;
  slideOffsets.clear();
  animate.mockClear();
  Element.prototype.animate = animate as unknown as Element['animate'];
  vi.stubGlobal('matchMedia', () => ({ matches: isMotionReduced }));
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function rectOf(this: Element) {
    if (this.tagName === 'UL') return new DOMRect(0, listTop, listWidth);
    const row = [...(this.parentElement?.children ?? [])].indexOf(this);
    return new DOMRect(0, listTop + row * ROW_HEIGHT + (slideOffsets.get(this) ?? 0));
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('useFlip', () => {
  it('slides each moved child from its old place, and leaves the others alone', () => {
    const { rerender } = render(<List ids={['a', 'b', 'c']} />);

    expect(animate).not.toHaveBeenCalled();

    rerender(<List ids={['b', 'a', 'c']} />);

    expect(animate).toHaveBeenCalledTimes(2);
    expect(slideOf('a')).toStrictEqual([
      [{ transform: 'translate(0px, -50px)' }, { transform: 'none' }],
      { duration: 300, easing: 'ease-out' },
    ]);
    expect(slideOf('b')).toStrictEqual([
      [{ transform: 'translate(0px, 50px)' }, { transform: 'none' }],
      { duration: 300, easing: 'ease-out' },
    ]);
  });

  it('does not slide when the list only scrolled between two orders', () => {
    const { rerender } = render(<List ids={['a', 'b']} />);
    listTop = -400;

    rerender(<List ids={['a', 'b', 'c']} />);

    expect(animate).not.toHaveBeenCalled();
  });

  it('does not slide from the places of another layout, after a resize of the list', () => {
    const { rerender } = render(<List ids={['a', 'b']} />);
    listWidth = 280;

    rerender(<List ids={['b', 'a']} />);

    expect(animate).not.toHaveBeenCalled();

    rerender(<List ids={['a', 'b']} />);

    expect(animate).toHaveBeenCalledTimes(2);
  });

  it('starts the next slide from where a child still sliding is shown', () => {
    const { container, rerender } = render(<List ids={['a', 'b', 'c']} />);
    rerender(<List ids={['c', 'a', 'b']} />);
    animate.mockClear();
    // c is still 30px under its new place, at the top, when the order changes again
    const [c] = container.querySelectorAll('li');
    if (c) slideOffsets.set(c, 30);

    rerender(<List ids={['a', 'c', 'b']} />);

    expect(slideOf('c')).toStrictEqual([
      [{ transform: 'translate(0px, -20px)' }, { transform: 'none' }],
      expect.anything(),
    ]);
    expect(slideOffsets.size).toBe(0);
  });

  it('lets the children jump for a visitor who asked for less motion', () => {
    isMotionReduced = true;
    const { rerender } = render(<List ids={['a', 'b']} />);

    rerender(<List ids={['b', 'a']} />);

    expect(animate).not.toHaveBeenCalled();
  });
});
