/** The deck of skills that the browser tests play: what it holds, and where it is on the page. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { FakeApi } from './fakeApi.ts';

import { SKILL_DECK } from '../../test/helpers/skillDeck.ts';
import { DATE } from '../../test/helpers/textMessages.ts';
import { boxOf } from './chatPage.ts';
import { startLayoutApi } from './layoutApi.ts';

/** A chat that answers with the deck. */
export const startDeckApi = (): Promise<FakeApi> =>
  startLayoutApi({ content: SKILL_DECK, date: DATE, id: 'skills', type: 'SKILLS' });

export const deck = (page: Page) => page.getByRole('region', { name: 'Skills' });
export const card = (page: Page, name: string) => deck(page).getByRole('article', { includeHidden: true, name });
export const skill = (page: Page, name: RegExp | string) => deck(page).getByRole('button', { name });
/** The card in front, by its title: the only one that the keyboard and a screen reader reach. */
export const expectFront = async (page: Page, name: string) => {
  await expect(deck(page).locator('article:not([inert])')).toHaveCount(1);
  await expect(deck(page).locator('article:not([inert])')).toHaveAccessibleName(name);
};

export async function middleOf(page: Page, name: RegExp) {
  const box = await boxOf(skill(page, name));
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}
