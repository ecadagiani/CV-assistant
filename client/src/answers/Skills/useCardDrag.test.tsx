/** A real mouse and real fingers drag the cards in e2e/skillsDrag.spec.ts. */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { SkillCategory } from '@cv-assistant/contract/payloads.ts';

import Skills from '.';
import { isDrag } from './useCardDrag';

const WINE: SkillCategory = {
  key: 'wine',
  links: [],
  skills: { A1: { item: { name: 'Wine', score: 3 }, variant: { name: 'Cider', score: 1 } } },
};
const ROSES: SkillCategory = { key: 'roses', links: [], skills: { A1: { item: { name: 'Roses', score: 3 } } } };

describe('isDrag', () => {
  it.each([
    { across: 7, down: 0, expected: false },
    { across: 8, down: 0, expected: true },
    { across: -8, down: 8, expected: true },
    { across: -8, down: 9, expected: false },
  ])(
    'should be $expected when a pointer has gone $across px sideways and $down px down',
    ({ across, down, expected }) => {
      expect(isDrag({ across, down })).toBe(expected);
    },
  );
});

describe('useCardDrag', () => {
  beforeEach(() => {
    HTMLElement.prototype.setPointerCapture = vi.fn(); // jsdom has none
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('should move the card with the pointer that drags it', () => {
    render(<Skills categories={[WINE, ROSES]} />);
    const card = screen.getByRole('article', { name: 'Wine' });

    fireEvent.pointerDown(card, { button: 0, buttons: 1, clientX: 200, isPrimary: true, pointerId: 1 });
    fireEvent.pointerMove(card, { buttons: 1, clientX: 140, pointerId: 1 });

    expect(card.style.getPropertyValue('--offset')).toBe('-60px');
  });

  it('should turn the deck when a drag ends before the page has shown it', () => {
    render(<Skills categories={[WINE, ROSES]} />);
    const card = screen.getByRole('article', { name: 'Wine' });

    act(() => {
      fireEvent.pointerDown(card, { button: 0, buttons: 1, clientX: 200, isPrimary: true, pointerId: 1 });
      fireEvent.pointerMove(card, { buttons: 1, clientX: 140, pointerId: 1 });
      fireEvent.pointerUp(card, { clientX: 140, pointerId: 1 });
    });

    expect(screen.getByText('Card 2 of 2: Roses')).toBeDefined();
  });

  it('should put the card back in its place when the browser takes the pointer, to zoom the page', () => {
    render(<Skills categories={[WINE, ROSES]} />);
    const card = screen.getByRole('article', { name: 'Wine' });
    fireEvent.pointerDown(card, { button: 0, buttons: 1, clientX: 200, isPrimary: true, pointerId: 1 });
    fireEvent.pointerMove(card, { buttons: 1, clientX: 140, pointerId: 1 });

    fireEvent.pointerCancel(card, { pointerId: 1 });

    expect(card.style.getPropertyValue('--offset')).toBe('0px');
  });

  it('should let a finger move around the page when the visitor has zoomed it', () => {
    vi.stubGlobal('visualViewport', { scale: 2 });
    render(<Skills categories={[WINE, ROSES]} />);
    const card = screen.getByRole('article', { name: 'Wine' });

    fireEvent.pointerDown(card, { button: 0, buttons: 1, clientX: 200, isPrimary: true, pointerId: 1 });
    fireEvent.pointerMove(card, { buttons: 1, clientX: 140, pointerId: 1 });

    expect(card.style.getPropertyValue('--offset')).toBe('0px');
  });

  it('should not press the skill under the pointer when the drag ends', () => {
    render(<Skills categories={[WINE, ROSES]} />);
    const skill = screen.getByRole('button', { name: /^Wine/ });
    fireEvent.pointerDown(skill, { button: 0, buttons: 1, clientX: 200, isPrimary: true, pointerId: 1 });
    fireEvent.pointerMove(skill, { buttons: 1, clientX: 180, pointerId: 1 });
    fireEvent.pointerUp(skill, { clientX: 180, pointerId: 1 });

    fireEvent.click(skill, { detail: 1 });

    expect(skill.ariaPressed).toBe('false');
  });

  it('should let the keyboard press a skill after a finger dragged the card, which ends without a click', () => {
    render(<Skills categories={[WINE, ROSES]} />);
    const skill = screen.getByRole('button', { name: /^Wine/ });
    fireEvent.pointerDown(skill, { button: 0, buttons: 1, clientX: 200, isPrimary: true, pointerId: 1 });
    fireEvent.pointerMove(skill, { buttons: 1, clientX: 180, pointerId: 1 });
    fireEvent.pointerUp(skill, { clientX: 180, pointerId: 1 });

    fireEvent.click(skill, { detail: 0 });

    expect(skill.ariaPressed).toBe('true');
  });
});
