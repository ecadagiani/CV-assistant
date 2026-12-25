/** A fictional deck of skills: a chat that answers with it, and where its cards are on the page. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { SkillCategory, SkillItem } from '@cv-assistant/contract/payloads.ts';

import type { FakeApi } from './fakeApi.ts';

import { DATE } from '../../test/helpers/textMessages.ts';
import { boxOf } from './chatPage.ts';
import { startOneAnswerApi } from './oneAnswerApi.ts';

/** The longest text of a skill. */
export const LONG_TEXT =
  'Kneaded by hand, left to rise for a whole night, and baked before the first guests come down the stairs.';

const item = (name: string, score: number, rest: Partial<SkillItem> = {}): SkillItem => ({ name, score, ...rest });

/** Three cards of different sizes. The longest names just fit in their box on a small phone. */
export const SKILL_DECK: SkillCategory[] = [
  {
    key: 'kitchen',
    links: [
      { from: 'A1', to: 'A2' },
      { from: 'A1', to: 'B2' },
      { from: 'C2', to: 'B3' },
    ],
    skills: {
      A1: { item: item('Cooking', 4, { highlight: true }) },
      A2: { item: item('Bread', 4, { tooltipText: LONG_TEXT }), variant: item('Sourdough', 2) },
      B2: { item: item('Knives', 3) },
      B3: { item: item('Confectionery', 2) },
      C2: { item: item('Soups', 5) },
      C3: { item: item('Smoked herring', 1) },
    },
  },
  {
    key: 'cellar',
    links: [{ from: 'A1', to: 'A2' }],
    skills: { A1: { item: item('Wine', 2, { highlight: true }) }, A2: { item: item('Cheese', 5) } },
  },
  {
    key: 'garden',
    links: [],
    skills: { A1: { item: item('Garden', 3, { highlight: true }) }, B1: { item: item('Beekeeping', 1) } },
  },
];

export const startDeckApi = (): Promise<FakeApi> =>
  startOneAnswerApi({ content: SKILL_DECK, date: DATE, id: 'skills', type: 'SKILLS' });

export const deck = (page: Page) => page.getByRole('region', { name: 'Skills' });
export const card = (page: Page, name: string) => deck(page).getByRole('article', { includeHidden: true, name });
export const skill = (page: Page, name: RegExp | string) => deck(page).getByRole('button', { name });

/** Checks which card is in front: it is the only one that the keyboard and a screen reader reach. */
export async function expectFront(page: Page, name: string): Promise<void> {
  const front = deck(page).locator('article:not([inert])');
  await expect(front).toHaveCount(1);
  await expect(front).toHaveAccessibleName(name);
}

/** Where a visitor presses a skill. */
export async function middleOf(page: Page, name: RegExp) {
  const { height, width, x, y } = await boxOf(skill(page, name));
  return { x: x + width / 2, y: y + height / 2 };
}
