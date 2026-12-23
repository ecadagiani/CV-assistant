/** The skills, played against the real client: the room of the cards, and the way through them with the keyboard. */
import { expect, test } from '@playwright/test';

import type { FakeApi } from './fakeApi.ts';

import { LONG_TEXT } from '../test/helpers/skillDeck.ts';
import { card, deck, expectFront, skill, startDeckApi } from './deck.ts';
import { DESKTOP, expectNothingSideways, openAnswer, PAGES, PHONE } from './layoutApi.ts';

let api: FakeApi;

test.beforeEach(async () => {
  api = await startDeckApi();
});

test.afterEach(async () => {
  await api.close();
});

for (const size of PAGES) {
  test(`holds in a page of ${String(size.width)} px, every card with the same height`, async ({ page }) => {
    await openAnswer(page, size);
    await expectFront(page, 'Cooking');
    await expectNothingSideways(page);

    const heights = await deck(page)
      .locator('article')
      .evaluateAll((cards) => cards.map((element) => (element as HTMLElement).offsetHeight));
    expect(heights).toHaveLength(3);
    expect(new Set(heights).size).toBe(1);

    // every name is inside its box, away from its border, but the longest word on the smallest phone, which touches it
    const margins = await card(page, 'Cooking')
      .getByRole('button')
      .evaluateAll((buttons) =>
        buttons.map((button) => {
          const box = button.firstElementChild?.getBoundingClientRect() ?? new DOMRect();
          const name = button.querySelector('span span')?.getBoundingClientRect() ?? new DOMRect();
          return Math.min(name.left - box.left, box.right - name.right) - 1;
        }),
      );
    expect(Math.min(...margins)).toBeGreaterThanOrEqual(size.width === PHONE.width ? 0 : 1.9);

    // no box over another one, or out of the card
    const boxes = await card(page, 'Cooking')
      .getByRole('button')
      .evaluateAll((buttons) =>
        buttons.map((button) => {
          const { bottom, left, right, top } = button.getBoundingClientRect();
          const edges = button.closest('article')?.getBoundingClientRect() ?? new DOMRect();
          return { bottom, isOut: left < edges.left || right > edges.right, left, right, top };
        }),
      );
    expect(boxes.filter(({ isOut }) => isOut)).toStrictEqual([]);
    for (const [index, box] of boxes.entries()) {
      const over = boxes
        .slice(index + 1)
        .filter(
          (other) =>
            other.left < box.right && other.right > box.left && other.top < box.bottom && other.bottom > box.top,
        );
      expect(over).toStrictEqual([]);
    }
  });
}

test('keeps the height of the cards whatever the visitor picks', async ({ page }) => {
  await openAnswer(page, PHONE);
  const heightOf = () => card(page, 'Cooking').evaluate((element) => (element as HTMLElement).offsetHeight);
  await expect(skill(page, /^Bread,/)).toBeVisible();
  const height = await heightOf();

  await skill(page, /^Bread,/).click();
  await expect(deck(page).getByText('Sourdough 2/5.')).toBeVisible();
  expect(await heightOf()).toBe(height);
  await skill(page, /^Sourdough,/).click();
  await expect(deck(page).getByText(LONG_TEXT)).toBeVisible();
  expect(await heightOf()).toBe(height);
});

test('turns the cards and picks a skill with the keyboard alone', async ({ browserName, page }) => {
  // on a Mac, Safari keeps the Tab key for the fields
  const tab = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
  await openAnswer(page, DESKTOP);
  await deck(page).getByRole('button', { name: 'Next card: Wine' }).focus();
  // from the buttons of the deck to the first skill of the front card, by-passing the cards behind
  await page.keyboard.press(tab);
  await expect(skill(page, 'Cooking, 4 out of 5')).toBeFocused();
  await expect(deck(page).getByText('Cooking 4/5.')).toBeVisible();

  await page.keyboard.press(tab);
  await expect(skill(page, 'Bread, 4 out of 5. On the back: Sourdough')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(deck(page).getByText('Sourdough 2/5. On the back: Bread.')).toBeVisible();

  await page.keyboard.press('ArrowRight');
  await expectFront(page, 'Wine');
  await expect(skill(page, 'Wine, 2 out of 5')).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expectFront(page, 'Garden');
  await expect(skill(page, 'Garden, 3 out of 5')).toBeFocused();

  // the last skill of the front card is the last stop of the deck
  await page.keyboard.press(tab);
  await page.keyboard.press(tab);
  expect(await deck(page).evaluate((element) => element.contains(document.activeElement))).toBe(false);
});

test('brings the previous card in one direction', async ({ page }) => {
  await openAnswer(page, DESKTOP);
  await expectFront(page, 'Cooking');
  const places = await deck(page).evaluate(async (section) => {
    const [front, , last] = [...section.querySelectorAll('article')];
    const end = front?.getBoundingClientRect().x ?? NaN;
    section.querySelector('button')?.click();
    const found: number[] = [];
    do {
      await new Promise(requestAnimationFrame);
      found.push((last?.getBoundingClientRect().x ?? NaN) - end);
    } while (last?.getAnimations().length);
    return found;
  });

  expect(places[0]).toBeLessThan(-100);
  expect(places.at(-1)).toBeCloseTo(0);
  expect(places).toStrictEqual(places.toSorted((a, b) => a - b));
});

test('draws the front card over the others, and the buttons over it', async ({ page }) => {
  await openAnswer(page, DESKTOP);
  /** The names of the cards from the top one to the bottom one, where all of them are. */
  const pile = () =>
    deck(page).evaluate((section) => {
      const cards = [...section.querySelectorAll('article')];
      const front = cards.find((element) => !element.inert)?.getBoundingClientRect() ?? new DOMRect();
      // the browser leaves out what is inert: the page is as it was before anything is drawn again
      const inertCards = cards.filter((element) => element.inert);
      for (const element of inertCards) element.inert = false;
      const elements = document.elementsFromPoint(front.x + 30, front.bottom - 8);
      for (const element of inertCards) element.inert = true;
      return elements.filter((element) => element.matches('article')).map((element) => element.ariaLabel);
    });
  await expectFront(page, 'Cooking');
  expect(await pile()).toStrictEqual(['Cooking', 'Wine', 'Garden']);

  await deck(page).getByRole('button', { name: 'Previous card: Garden' }).click();
  await expectFront(page, 'Garden');
  await expect.poll(pile).toStrictEqual(['Garden', 'Cooking', 'Wine']);

  await deck(page).getByRole('button', { name: 'Next card: Cooking' }).click();
  await expect.poll(pile).toStrictEqual(['Cooking', 'Wine', 'Garden']);
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true });

  test('shows the text of a skill on a tap', async ({ page }) => {
    await openAnswer(page, PHONE);
    await expect(card(page, 'Cooking').getByText('Pick a skill.')).toBeVisible();

    await skill(page, /^Bread,/).tap();
    await expect(deck(page).getByText('Sourdough 2/5.')).toBeVisible();
    await skill(page, /^Sourdough,/).tap();
    await expect(deck(page).getByText(LONG_TEXT)).toBeVisible();
  });
});
