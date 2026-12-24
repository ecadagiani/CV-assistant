/** The front card pulled by a pointer. What the browser does with a finger or a mouse that leaves is in e2e/skillsDrag.spec.ts. */
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { SKILL_DECK } from '../../../test/helpers/skillDeck.ts';
import Skills from './index.tsx';

const START = { clientX: 200, clientY: 200 };
const POINTER = { button: 0, buttons: 1, isPrimary: true, pointerId: 1 };

/** The card in front: the others are inert. */
const frontCard = () => {
  const card = document.querySelector<HTMLElement>('article:not([inert])');
  if (!card) throw new Error('No card is in front');
  return card;
};
const frontTitle = () => frontCard().getAttribute('aria-label');
const distance = () => frontCard().style.getPropertyValue('--distance');
const bread = () => within(frontCard()).getByRole('button', { name: /^Bread/ });

/** Moves the pointer to so many pixels from where it was put down, on the skill of the bread. */
const move = (across: number, down = 0, rest = {}) => {
  const place = { clientX: START.clientX + across, clientY: START.clientY + down };
  fireEvent.pointerMove(bread(), { ...POINTER, ...place, ...rest });
};
const release = (across: number, down = 0) => {
  const place = { clientX: START.clientX + across, clientY: START.clientY + down };
  fireEvent.pointerUp(bread(), { ...POINTER, ...place, buttons: 0 });
};
const pull = (across: number, down = 0) => {
  fireEvent.pointerDown(bread(), { ...POINTER, ...START });
  move(across / 2, down / 2);
  move(across, down);
};
const pullAndRelease = (across: number, down?: number) => {
  pull(across, down);
  release(across, down);
};

beforeEach(() => {
  // jsdom has no pointer capture
  Object.assign(HTMLElement.prototype, { setPointerCapture: vi.fn() });
  render(<Skills categories={SKILL_DECK} />);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

it('pulls the card, which leaves on the left for the next one', () => {
  pull(-60);
  expect(distance()).toBe('-60px');

  release(-60);
  expect(frontTitle()).toBe('Wine');
});

it('brings the previous card when it goes to the right', () => {
  pullAndRelease(60);
  expect(frontTitle()).toBe('Garden');
});

it('turns the card when it is faster than the page is drawn', () => {
  act(() => {
    pullAndRelease(-60);
  });
  expect(frontTitle()).toBe('Wine');
});

it.each([
  ['too short', -56, 0],
  ['that goes down the page', -60, 80],
])('does nothing when it is %s', (_, across, down) => {
  pullAndRelease(across, down);
  expect(frontTitle()).toBe('Cooking');
});

it('does nothing when the browser takes the pointer, to scroll or to zoom the page', () => {
  pull(-60);
  fireEvent.pointerCancel(bread(), POINTER);

  expect(frontTitle()).toBe('Cooking');
  expect(distance()).toBe('0px');
});

it('leaves a finger move around a page that the visitor zoomed', () => {
  vi.stubGlobal('visualViewport', { scale: 2 });
  pullAndRelease(-60);
  expect(frontTitle()).toBe('Cooking');
});

it('forgets a press that was released outside the deck', () => {
  fireEvent.pointerDown(bread(), { ...POINTER, ...START });
  move(-60, 0, { buttons: 0 });
  move(-80, 0, { buttons: 0 });
  expect(distance()).toBe('0px');

  // the next press is one
  fireEvent.click(bread(), { detail: 1 });
  expect(screen.getByRole('button', { name: /^Sourdough/ })).toBeDefined();
});

it('is not a press on the skill where it ends', () => {
  pullAndRelease(-20);
  fireEvent.click(bread(), { detail: 1 });
  expect(bread().getAttribute('aria-pressed')).toBe('false');

  fireEvent.click(bread(), { detail: 1 });
  expect(screen.getByRole('button', { name: /^Sourdough/ })).toBeDefined();
});

it('leaves the keyboard alone when a finger ends it without a click', () => {
  pullAndRelease(-20);

  fireEvent.click(bread(), { detail: 0 });
  expect(screen.getByRole('button', { name: /^Sourdough/ })).toBeDefined();
});
