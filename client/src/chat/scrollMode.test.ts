import { describe, expect, it } from 'vitest';

import type { ScrollMode } from './scrollMode.ts';

import { readScroll } from './scrollMode.ts';

const TARGET = 1000;
const END = 3000;

type Changes = {
  /** How much longer the content gets. */
  endMove?: number;
  hasVisitorInput?: boolean;
  /** How far the target moves: as much as the end unless the test gives it, as when a text above both changes. */
  targetMove?: number;
};

/** Moves the conversation between two distances to its target, negative under it. */
function scroll(
  mode: ScrollMode,
  from: number,
  to: number,
  { endMove = 0, hasVisitorInput = true, targetMove = endMove }: Changes = {},
) {
  return readScroll(mode, {
    from: { end: END, target: TARGET - targetMove, top: TARGET - from },
    hasVisitorInput,
    to: { end: END + endMove, target: TARGET, top: TARGET - to },
  });
}

describe('readScroll', () => {
  it.each<[string, ScrollMode, number, number, null | ScrollMode]>([
    ['goes up from the target', 'following', 0, 60, 'above'],
    ['goes on up', 'above', 60, 120, 'above'],
    ['comes down, still above the target', 'above', 120, 60, 'above'],
    ['comes back to the target', 'above', 60, 0, 'following'],
    ['comes back as near as a zoomed-out browser can', 'above', 60, 1.33, 'following'],
    ['goes down past the target', 'above', 60, -300, 'under'],
    ['reads down from the target', 'following', 0, -300, 'under'],
    ['goes back up to the target', 'under', -300, 0, 'following'],
    ['goes back up past the target', 'under', -300, 60, 'above'],
    ['stops a smooth scroll of the chat', 'gliding', 500, 550, 'above'],
    ['makes a move too short to count', 'following', 1.5, 2.5, null],
  ])('knows a visitor who %s', (_move, mode, from, to, expected) => {
    expect(scroll(mode, from, to)).toBe(expected);
  });

  it.each<[string, ScrollMode, number, number, Changes]>([
    ['a smooth scroll on its way', 'gliding', 500, 300, { hasVisitorInput: false }],
    ['a smooth scroll past a target that moved up', 'gliding', 10, -300, { hasVisitorInput: false }],
    ['a move up of the browser', 'following', 0, 60, { hasVisitorInput: false }],
    ['a move up with a shorter content', 'following', 0, 60, { endMove: -100 }],
    [
      'a move down of the browser with a longer content',
      'following',
      0,
      -40,
      { endMove: 3780, hasVisitorInput: false },
    ],
    [
      'a move down of the browser with a target that moves alone',
      'following',
      0,
      -40,
      { hasVisitorInput: false, targetMove: 40 },
    ],
    ['a longer content under a page that does not move', 'following', 60, 60, { endMove: 500 }],
    ['a target that moves up', 'following', -300, -300, {}],
    ['a target that moves up with a shorter content', 'following', -300, -250, { endMove: -100 }],
  ])('takes no visitor for %s', (_move, mode, from, to, options) => {
    expect(scroll(mode, from, to, options)).toBe(mode);
  });

  it.each<[string, Changes]>([
    ['whose moves send no event, as with a screen reader', { hasVisitorInput: false }],
    ['while the content gets longer', { endMove: 500 }],
    [
      'without an event, while the answer grows under the page',
      { endMove: 500, hasVisitorInput: false, targetMove: 0 },
    ],
  ])('knows a visitor who reads down from the target, %s', (_case, options) => {
    expect(scroll('following', 0, -300, options)).toBe('under');
  });

  it('leaves in place a visitor who reads above when the target comes above them', () => {
    expect(scroll('above', -300, -300)).toBe('under');
  });
});
