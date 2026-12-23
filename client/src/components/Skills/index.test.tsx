import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { SkillCategory, SkillItem } from '@cv-assistant/contract/payloads.ts';

import i18n from '../../i18n/index.ts';
import Skills from './index.tsx';

const item = (name: string, score: number, rest: Partial<SkillItem> = {}): SkillItem => ({
  image: '',
  name,
  score,
  ...rest,
});

const KITCHEN: SkillCategory = {
  key: 'kitchen',
  links: [
    { from: 'B1', to: 'A2' },
    { from: 'B1', to: 'B2' },
  ],
  skills: {
    A2: { item: item('Pasta', 2), variant: item('Gnocchi', 1, { tooltipText: 'With the potatoes of the garden.' }) },
    B1: { item: item('Cooking', 5, { highlight: true, tooltipText: 'Every evening, for forty guests.' }) },
    B2: { item: item('Bread', 4) },
  },
};
const category = (name: string): SkillCategory => ({
  key: name,
  links: [],
  skills: { A1: { item: item(name, 3, { highlight: true }) }, A2: { item: item(`${name} keys`, 3) } },
});
const CATEGORIES = [KITCHEN, category('Cellar'), category('Garden')];

const deck = () => screen.getByRole('region', { name: 'Skills' });
/** The card in front, by its title: the others are out of reach. */
const frontCard = () => {
  const [card, ...others] = [...deck().querySelectorAll('article')].filter((article) => !article.hasAttribute('inert'));
  if (!card || others.length > 0) throw new Error('One card should be in reach');
  return card;
};
const frontTitle = () => frontCard().getAttribute('aria-label');
const skill = (name: RegExp | string) => within(frontCard()).getByRole('button', { name });
const readout = () => frontCard().querySelector('[aria-live]')?.textContent;

describe('the cards', () => {
  it('are named by their main skill, one in reach at a time', () => {
    render(<Skills categories={CATEGORIES} />);

    expect(frontTitle()).toBe('Cooking');
    expect(screen.getByText('Card 1 of 3: Cooking')).toBeDefined();
    expect(within(frontCard()).getByText('5 cells: mastery')).toBeDefined();
  });

  it('turn with the keys, and go round', () => {
    render(<Skills categories={CATEGORIES} />);

    fireEvent.click(screen.getByRole('button', { name: 'Next card: Cellar' }));
    expect(frontTitle()).toBe('Cellar');
    expect(screen.getByText('2/3')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Next card: Garden' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next card: Cooking' }));
    expect(frontTitle()).toBe('Cooking');

    fireEvent.click(screen.getByRole('button', { name: 'Previous card: Garden' }));
    expect(frontTitle()).toBe('Garden');
  });

  it('turn with the arrow keys, and give the focus to the first skill of the next one', () => {
    render(<Skills categories={CATEGORIES} />);
    const next = screen.getByRole('button', { name: 'Next card: Cellar' });

    // from the keys of the deck, the focus stays there
    next.focus();
    fireEvent.keyDown(next, { key: 'ArrowRight' });
    expect(frontTitle()).toBe('Cellar');
    expect(document.activeElement).toBe(next);

    act(() => {
      skill('Cellar keys, 3 out of 5').focus();
    });
    fireEvent.keyDown(skill('Cellar keys, 3 out of 5'), { key: 'ArrowLeft' });
    expect(frontTitle()).toBe('Cooking');
    expect(document.activeElement).toBe(skill('Cooking, 5 out of 5'));
  });

  it.each(['altKey', 'ctrlKey', 'metaKey', 'shiftKey'])('leave an arrow with %s to the browser', (modifier) => {
    render(<Skills categories={CATEGORIES} />);

    // false: the deck has prevented what the browser does with the key
    expect(fireEvent.keyDown(deck(), { key: 'ArrowRight', [modifier]: true })).toBe(true);
    expect(frontTitle()).toBe('Cooking');
  });

  it('have no key to turn a card that is alone', () => {
    render(<Skills categories={[KITCHEN]} />);

    expect(screen.queryByRole('button', { name: /card/ })).toBeNull();
    fireEvent.keyDown(skill(/^Bread/), { key: 'ArrowRight' });
    expect(frontTitle()).toBe('Cooking');
  });
});

describe('a skill', () => {
  it('draws its score, and the one of its back once it is pressed', () => {
    render(<Skills categories={CATEGORIES} />);
    const score = (name: RegExp) => {
      const cells = [...skill(name).querySelectorAll('i')];
      const isEmpty = (cell: Element) => getComputedStyle(cell).backgroundColor === 'rgba(0, 0, 0, 0)';
      return `${cells.filter((cell) => !isEmpty(cell)).length}/${cells.length}`;
    };

    expect([score(/^Cooking/), score(/^Bread/), score(/^Pasta/)]).toStrictEqual(['5/5', '4/5', '2/5']);
    fireEvent.click(skill(/^Pasta/));
    expect(score(/^Gnocchi/)).toBe('1/5');
  });

  it('tells its detail at the bottom of the card, on a press, under a mouse or with the keyboard', () => {
    render(<Skills categories={CATEGORIES} />);
    expect(readout()).toBe('Pick a skill.');

    fireEvent.click(skill('Cooking, 5 out of 5'));
    expect(readout()).toBe('Cooking 5/5. Every evening, for forty guests.');

    fireEvent.pointerEnter(skill('Bread, 4 out of 5'), { pointerType: 'mouse' });
    expect(readout()).toBe('Bread 4/5.');

    fireEvent.pointerEnter(skill('Cooking, 5 out of 5'), { pointerType: 'touch' });
    expect(readout()).toBe('Bread 4/5.');

    act(() => {
      skill('Cooking, 5 out of 5').focus();
    });
    expect(readout()).toBe('Cooking 5/5. Every evening, for forty guests.');
  });

  it('shows the one on its back when it is pressed, and comes back', () => {
    render(<Skills categories={CATEGORIES} />);
    const pasta = skill('Pasta, 2 out of 5. On the back: Gnocchi');
    expect(pasta.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(pasta);
    expect(pasta.getAttribute('aria-label')).toBe('Gnocchi, 1 out of 5. On the back: Pasta');
    expect(pasta.getAttribute('aria-pressed')).toBe('true');
    expect(readout()).toBe('Gnocchi 1/5. With the potatoes of the garden. On the back: Pasta.');

    fireEvent.click(pasta);
    expect(readout()).toBe('Pasta 2/5. On the back: Gnocchi.');
  });

  it('does not say that it is pressed when it has no back', () => {
    render(<Skills categories={CATEGORIES} />);
    expect(skill(/^Bread/).hasAttribute('aria-pressed')).toBe(false);
  });

  it('comes in the order of the rows', () => {
    render(<Skills categories={CATEGORIES} />);
    expect(
      within(frontCard())
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toStrictEqual(['Cooking', 'Pasta', 'Bread']);
  });

  it('speaks the language of the page, with its spaces', async () => {
    await act(() => i18n.changeLanguage('fr'));
    const french = {
      ...KITCHEN,
      skills: { A1: { item: item('Bread', 5, { tooltipText: 'Son four : tous les jours' }) } },
    };
    render(<Skills categories={[french]} />);

    fireEvent.click(screen.getByRole('button', { name: 'Bread, 5 sur 5' }));
    expect(screen.getByText(/Son four\u00A0: tous les jours/, { normalizer: String })).toBeDefined();
  });
});

describe('the links', () => {
  it('are drawn between two rows, and reported once in the console within a row', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const links = [...KITCHEN.links, { from: 'A2', to: 'B2' }];
    const { container, rerender } = render(<Skills categories={[{ ...KITCHEN, links }]} />);
    rerender(<Skills categories={[{ ...KITCHEN, links }]} />);

    expect(container.querySelectorAll('line')).toHaveLength(2);
    expect(consoleError).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('from A2 to B2'));
  });
});
