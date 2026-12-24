/** The parts of the page that several browser tests use: a part that changes its name changes it here. */
import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

/** The messages, without the replies and the input under them. */
export const chat = (page: Page) => page.locator('#messages-container');
/** A question and its answers. Two answers can hold the same line: look for it in the exchange of its question. */
export const exchangeOf = (page: Page, question: string) => chat(page).getByRole('group', { name: question });
export const chatInput = (page: Page) => page.getByRole('textbox', { name: 'Your question' });
export const sendButton = (page: Page) => page.getByRole('button', { exact: true, name: 'Send' });
/** A reply that the page proposes, by its text. */
export const reply = (page: Page, text: string) => page.getByRole('button', { name: text });

/** A line above the input, by its text: what the visitor must know before they write. */
export const notice = (page: Page, text: string) => page.getByRole('status').filter({ hasText: text });

/** Types a question, then sends it with the keyboard once the input holds it. */
export async function ask(page: Page, question: string): Promise<void> {
  await chatInput(page).fill(question);
  await expect(chatInput(page)).toHaveValue(question);
  await chatInput(page).press('Enter');
}

/** Goes to the next control with the keyboard. On a Mac, Safari keeps the Tab key alone for the fields. */
export function pressTab(page: Page): Promise<void> {
  const isSafari = page.context().browser()?.browserType().name() === 'webkit' && process.platform === 'darwin';
  return page.keyboard.press(isSafari ? 'Alt+Tab' : 'Tab');
}

/** Starts a new conversation from the menu. */
export async function restart(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('menuitem', { name: 'Start over' }).click();
}

/** Where an element stands in the window. */
export async function boxOf(element: Locator) {
  const box = await element.boundingBox();
  if (!box) throw new TypeError('The element is not on the page');
  return { ...box, bottom: box.y + box.height, right: box.x + box.width };
}
