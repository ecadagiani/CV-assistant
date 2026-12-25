/** The parts of the page that several specs use, and what a visitor does with them. */
import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

/** The name of the owner of the site, which is the title of the page. */
export const ownerName = (page: Page) => page.getByRole('heading', { level: 1, name: 'Eden Cadagiani' });
/** The messages, without the replies and the input under them. */
export const chat = (page: Page) => page.locator('#messages-container');
/** The box that scrolls, around the messages. */
export const chatScroller = (page: Page) => page.locator('#message-list');
/** A question and its answers. Two answers can hold the same line: look for it in the exchange of its question. */
export const exchangeOf = (page: Page, question: string) => chat(page).getByRole('group', { name: question });
export const chatInput = (page: Page) => page.getByRole('textbox', { name: 'Your question' });
export const sendButton = (page: Page) => page.getByRole('button', { exact: true, name: 'Send' });
/** The button that opens the menu, and is then called "Close the menu". */
export const menuButton = (page: Page) => page.getByRole('button', { exact: true, name: 'Menu' });
export const contactForm = (page: Page) => page.getByRole('form', { name: 'Write to Eden' });
/** A button, by its whole name. */
export const button = (page: Page, name: string) => page.getByRole('button', { exact: true, name });
/** A reply that the page suggests, by its text. */
export const reply = (page: Page, text: string) => page.getByRole('button', { name: text });
/** The button that takes a visitor who reads far above back to the last answer. */
export const latestAnswerButton = (page: Page) => page.getByRole('button', { name: 'Latest answer' });
/** What the line above the input tells the visitor: a limit, a wait, a restart. */
export const notice = (page: Page, text: string) => page.getByRole('status').filter({ hasText: text });

/** Opens the page, and waits for the end of the welcome: the replies come last. */
export async function openPage(page: Page): Promise<void> {
  await page.goto('/');
  await expect(reply(page, 'Skills')).toBeVisible();
}

/** Opens the page in a window of this size, and waits for the end of the welcome. */
export async function openPageAt(page: Page, width: number, height: number): Promise<void> {
  await page.setViewportSize({ height, width });
  await openPage(page);
}

/** Types a question, then sends it with the keyboard. */
export async function ask(page: Page, question: string): Promise<void> {
  await chatInput(page).fill(question);
  await expect(chatInput(page)).toHaveValue(question);
  await chatInput(page).press('Enter');
}

/** Starts a new conversation from the menu. */
export async function restart(page: Page): Promise<void> {
  await menuButton(page).click();
  await page.getByRole('menuitem', { name: 'Start over' }).click();
}

const isWebkit = (page: Page) => page.context().browser()?.browserType().name() === 'webkit';

/** Goes to the next control. On a Mac, Safari keeps Tab for the text fields: Option and Tab reach the buttons. */
export function pressTab(page: Page): Promise<void> {
  return page.keyboard.press(isWebkit(page) && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab');
}

/** Goes to the previous control. */
export function pressShiftTab(page: Page): Promise<void> {
  return page.keyboard.press(isWebkit(page) ? 'Alt+Shift+Tab' : 'Shift+Tab');
}

/** Waits until the page has no dialog left. It hides them a few milliseconds before, when a key still opens nothing. */
export const expectNoDialog = (page: Page) => expect(page.locator('dialog')).toHaveCount(0);

/** Where an element stands in the window. */
export async function boxOf(element: Locator) {
  const box = await element.boundingBox();
  if (!box) throw new TypeError('The element is not on the page');
  return { ...box, bottom: box.y + box.height, right: box.x + box.width };
}
