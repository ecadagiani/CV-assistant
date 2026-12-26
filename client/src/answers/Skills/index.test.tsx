/** What a visitor reads in the deck. The browser tests play the mouse, the fingers and the movements of the cards. */
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { SkillCategory } from '@cv-assistant/contract/payloads.ts';

import i18n from 'src/i18n';

import Skills from '.';

const KITCHEN: SkillCategory = {
  key: 'kitchen',
  links: [
    { from: 'B1', to: 'A2' },
    { from: 'B1', to: 'B2' },
  ],
  skills: {
    A2: { item: { name: 'Pasta', score: 2 }, variant: { name: 'Gnocchi', score: 1, tooltipText: 'On Thursdays.' } },
    B1: { item: { highlight: true, name: 'Cooking', score: 5, tooltipText: 'Every evening.' } },
    B2: { item: { name: 'Bread', score: 4 } },
  },
};
const CELLAR: SkillCategory = {
  key: 'cellar',
  links: [],
  skills: { A1: { item: { highlight: true, name: 'Wine', score: 3 } } },
};
const GARDEN: SkillCategory = { key: 'garden', links: [], skills: { A1: { item: { name: 'Roses', score: 3 } } } };

describe('Skills', () => {
  describe('the cards', () => {
    it('should start with the first one, named after its main skill', () => {
      render(<Skills categories={[KITCHEN, CELLAR, GARDEN]} />);

      expect(screen.getByText('Card 1 of 3: Cooking')).toBeDefined();
    });

    it('should turn to the next one when its button is pressed', () => {
      render(<Skills categories={[KITCHEN, CELLAR, GARDEN]} />);

      fireEvent.click(screen.getByRole('button', { name: 'Next card: Wine' }));

      expect(screen.getByText('Card 2 of 3: Wine')).toBeDefined();
    });

    it('should go round to the last one from the first', () => {
      render(<Skills categories={[KITCHEN, CELLAR, GARDEN]} />);

      fireEvent.click(screen.getByRole('button', { name: 'Previous card: Roses' }));

      expect(screen.getByText('Card 3 of 3: Roses')).toBeDefined();
    });

    it('should go round to the first one from the last', () => {
      render(<Skills categories={[KITCHEN, CELLAR, GARDEN]} />);
      fireEvent.click(screen.getByRole('button', { name: 'Previous card: Roses' }));

      fireEvent.click(screen.getByRole('button', { name: 'Next card: Cooking' }));

      expect(screen.getByText('Card 1 of 3: Cooking')).toBeDefined();
    });

    it('should leave the focus on a button of the deck when an arrow key turns them', () => {
      render(<Skills categories={[KITCHEN, CELLAR, GARDEN]} />);
      const next = screen.getByRole('button', { name: 'Next card: Wine' });
      next.focus();

      fireEvent.keyDown(next, { key: 'ArrowRight' });

      expect(document.activeElement).toBe(next);
    });

    it.each(['altKey', 'ctrlKey', 'metaKey', 'shiftKey'])('should not turn when an arrow comes with %s', (modifier) => {
      render(<Skills categories={[KITCHEN, CELLAR, GARDEN]} />);

      fireEvent.keyDown(screen.getByRole('region', { name: 'Skills' }), { key: 'ArrowRight', [modifier]: true });

      expect(screen.getByText('Card 1 of 3: Cooking')).toBeDefined();
    });

    it('should go on moving when an animation ends inside a card', () => {
      render(<Skills categories={[KITCHEN, CELLAR, GARDEN]} />);
      fireEvent.click(screen.getByRole('button', { name: 'Next card: Wine' }));
      const card = screen.getByRole('article', { hidden: true, name: 'Cooking' });
      const movingClass = card.className;

      // the name that React listens to in jsdom, which has no AnimationEvent
      fireEvent(within(card).getByText('Pick a skill.'), new Event('webkitAnimationEnd', { bubbles: true }));

      expect(card.className).toBe(movingClass);
    });

    it('should have no button to turn when there is only one', () => {
      render(<Skills categories={[GARDEN]} />);

      expect(screen.getAllByRole('button').map(({ ariaLabel }) => ariaLabel)).toStrictEqual(['Roses, 3 out of 5']);
    });

    it('should stay in place when there is only one and an arrow key is pressed', () => {
      render(<Skills categories={[GARDEN]} />);
      const card = screen.getByRole('article', { name: 'Roses' });
      const restingClass = card.className;

      fireEvent.keyDown(card, { key: 'ArrowRight' });

      expect(card.className).toBe(restingClass);
    });

    it('should leave the focus on a skill when there is only one and an arrow key is pressed', () => {
      render(<Skills categories={[KITCHEN]} />);
      const bread = screen.getByRole('button', { name: 'Bread, 4 out of 5' });
      bread.focus();

      fireEvent.keyDown(bread, { key: 'ArrowRight' });

      expect(document.activeElement).toBe(bread);
    });
  });

  describe('a skill', () => {
    it('should be asked for until the visitor picks one', () => {
      render(<Skills categories={[KITCHEN]} />);

      expect(screen.getByText('Pick a skill.')).toBeDefined();
    });

    it('should tell its detail when it is pressed', () => {
      render(<Skills categories={[KITCHEN]} />);

      fireEvent.click(screen.getByRole('button', { name: 'Cooking, 5 out of 5' }));

      expect(screen.getByText('5/5. Every evening.')).toBeDefined();
    });

    it('should tell its detail when a mouse is over it', () => {
      render(<Skills categories={[KITCHEN]} />);

      fireEvent.pointerEnter(screen.getByRole('button', { name: 'Bread, 4 out of 5' }), { pointerType: 'mouse' });

      expect(screen.getByText('4/5.')).toBeDefined();
    });

    it('should wait for the press when a finger touches it, which may be the start of a drag', () => {
      render(<Skills categories={[KITCHEN]} />);

      fireEvent.pointerEnter(screen.getByRole('button', { name: 'Bread, 4 out of 5' }), { pointerType: 'touch' });

      expect(screen.getByText('Pick a skill.')).toBeDefined();
    });

    it('should name the skill on its back', () => {
      render(<Skills categories={[KITCHEN]} />);

      expect(
        screen.getByRole('button', { name: 'Pasta, 2 out of 5. On the back: Gnocchi', pressed: false }),
      ).toBeDefined();
    });

    it('should not be a button to press down when it has no back', () => {
      render(<Skills categories={[KITCHEN]} />);

      expect(screen.getByRole('button', { name: 'Bread, 4 out of 5' }).ariaPressed).toBeNull();
    });

    it('should show the skill on its back when it is pressed', () => {
      render(<Skills categories={[KITCHEN]} />);

      fireEvent.click(screen.getByRole('button', { name: /^Pasta/ }));

      expect(
        screen.getByRole('button', { name: 'Gnocchi, 1 out of 5. On the back: Pasta', pressed: true }),
      ).toBeDefined();
    });

    it('should come back when it is pressed again', () => {
      render(<Skills categories={[KITCHEN]} />);
      fireEvent.click(screen.getByRole('button', { name: /^Pasta/ }));

      fireEvent.click(screen.getByRole('button', { name: /^Gnocchi/ }));

      expect(screen.getByText('2/5. On the back: Gnocchi.')).toBeDefined();
    });

    it('should write its detail with the spaces of French when the page is in French', async () => {
      await act(() => i18n.changeLanguage('fr'));
      const skills = { A1: { item: { name: 'Pain', score: 5, tooltipText: 'Au four : tous les jours' } } };
      render(<Skills categories={[{ key: 'bread', links: [], skills }]} />);

      fireEvent.click(screen.getByRole('button', { name: 'Pain, 5 sur 5' }));

      expect(screen.getByText(/Au four\u00A0: tous les jours/, { normalizer: String })).toBeDefined();
    });

    it('should have a line to each skill that it is linked with', () => {
      const { container } = render(<Skills categories={[KITCHEN]} />);

      expect(container.querySelectorAll('line')).toHaveLength(2);
    });

    it('should report its link in the console when no line can show it', () => {
      vi.spyOn(console, 'error').mockReturnValue();

      render(<Skills categories={[{ ...KITCHEN, links: [{ from: 'A2', to: 'B2' }] }]} />);

      expect(console.error).toHaveBeenCalledExactlyOnceWith(
        'The skill link from A2 to B2 is not drawn: both are on one row',
      );
    });
  });
});
