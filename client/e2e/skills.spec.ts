/** The deck of skills: its cards on every size of page, and what a visitor does with them without dragging one. */
import { expect } from '@playwright/test';

import { pressTab } from './helpers/chatPage.ts';
import { DESKTOP, openAnswer, PAGE_SIZES, SMALL_PHONE } from './helpers/oneAnswerApi.ts';
import { expectNoSidewaysScroll } from './helpers/scroll.ts';
import { card, deck, expectFront, LONG_TEXT, skill, startDeckApi } from './helpers/skillDeck.ts';
import { testWith } from './helpers/test.ts';

const test = testWith(startDeckApi);

for (const size of PAGE_SIZES) {
  test(`fits in a page of ${String(size.width)} px, with cards of the same height`, async ({ page }) => {
    await openAnswer(page, size);
    await expectFront(page, 'Cooking');
    await expectNoSidewaysScroll(page);

    await test.step('the cards have the same height', async () => {
      const heights = await deck(page)
        .locator('article')
        .evaluateAll((cards) => cards.map((element) => (element as HTMLElement).offsetHeight));
      expect(heights).toHaveLength(3);
      expect(new Set(heights).size).toBe(1);
    });

    const skills = card(page, 'Cooking').getByRole('button');
    await test.step('each name stays inside its box', async () => {
      const margins = await skills.evaluateAll((buttons) =>
        buttons.map((button) => {
          const box = button.firstElementChild?.getBoundingClientRect() ?? new DOMRect();
          const name = button.querySelector('span span')?.getBoundingClientRect() ?? new DOMRect();
          return Math.min(name.left - box.left, box.right - name.right) - 1; // the border
        }),
      );
      // on the smallest phone, the longest word touches the border
      expect(Math.min(...margins)).toBeGreaterThanOrEqual(size.width === SMALL_PHONE.width ? 0 : 1.9);
    });

    await test.step('no box covers another one, or leaves the card', async () => {
      const boxes = await skills.evaluateAll((buttons) =>
        buttons.map((button) => {
          const { bottom, left, right, top } = button.getBoundingClientRect();
          const edges = button.closest('article')?.getBoundingClientRect() ?? new DOMRect();
          return { bottom, isOut: left < edges.left || right > edges.right, left, right, top };
        }),
      );
      expect(boxes.filter(({ isOut }) => isOut)).toStrictEqual([]);
      for (const [index, box] of boxes.entries()) {
        const isCovered = (other: typeof box) =>
          other.left < box.right && other.right > box.left && other.top < box.bottom && other.bottom > box.top;
        expect(boxes.slice(index + 1).filter(isCovered)).toStrictEqual([]);
      }
    });
  });
}

test('keeps the height of the cards whatever the visitor picks', async ({ page }) => {
  await openAnswer(page, SMALL_PHONE);
  const readHeight = () => card(page, 'Cooking').evaluate((element) => (element as HTMLElement).offsetHeight);
  await expect(skill(page, /^Bread,/)).toBeVisible();
  const height = await readHeight();

  await skill(page, /^Bread,/).click();
  await expect(deck(page).getByText('Sourdough 2/5.')).toBeVisible();
  expect(await readHeight()).toBe(height);

  await skill(page, /^Sourdough,/).click();
  await expect(deck(page).getByText(LONG_TEXT)).toBeVisible();
  expect(await readHeight()).toBe(height);
});

test('turns the cards and picks a skill with the keyboard alone', async ({ page }) => {
  await openAnswer(page, DESKTOP);
  await deck(page).getByRole('button', { name: 'Next card: Wine' }).focus();
  // from the turn buttons to the first skill of the front card: Tab skips the cards behind it
  await pressTab(page);
  await expect(skill(page, 'Cooking, 4 out of 5')).toBeFocused();
  await expect(deck(page).getByText('Cooking 4/5.')).toBeVisible();

  await pressTab(page);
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

  // Tab leaves the deck after the last skill of the front card
  await pressTab(page);
  await pressTab(page);
  expect(await deck(page).evaluate((element) => element.contains(document.activeElement))).toBe(false);
});

test('slides the previous card in from the left, always in the same direction', async ({ page }) => {
  await openAnswer(page, DESKTOP);
  await expectFront(page, 'Cooking');
  // slower than for a visitor, whose first step lasts 32 ms: a busy machine would miss it
  await page.addStyleTag({ content: ':root { --d-card: 2s steps(5, end); }' });

  /** How far the last card is from the place in front, in px, at each frame. */
  const distances = await deck(page).evaluate(async (section) => {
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

  expect(distances[0]).toBeLessThan(-100);
  expect(distances.at(-1)).toBeCloseTo(0);
  expect(distances).toStrictEqual(distances.toSorted((a, b) => a - b));
});

test('draws the front card over the others, and the turn buttons over it', async ({ page }) => {
  await openAnswer(page, DESKTOP);
  /** The names of the cards, from the top one to the bottom one, at a point that all of them cover. */
  const readPile = () =>
    deck(page).evaluate((section) => {
      const cards = [...section.querySelectorAll('article')];
      const front = cards.find((element) => !element.inert)?.getBoundingClientRect() ?? new DOMRect();
      // elementsFromPoint skips inert elements: for the time of this call, no card is inert
      const inertCards = cards.filter((element) => element.inert);
      for (const element of inertCards) element.inert = false;
      const elements = document.elementsFromPoint(front.x + 30, front.bottom - 8);
      for (const element of inertCards) element.inert = true;
      return elements.filter((element) => element.matches('article')).map((element) => element.ariaLabel);
    });
  await expectFront(page, 'Cooking');
  expect(await readPile()).toStrictEqual(['Cooking', 'Wine', 'Garden']);

  await deck(page).getByRole('button', { name: 'Previous card: Garden' }).click();
  await expectFront(page, 'Garden');
  await expect.poll(readPile).toStrictEqual(['Garden', 'Cooking', 'Wine']);

  await deck(page).getByRole('button', { name: 'Next card: Cooking' }).click();
  await expect.poll(readPile).toStrictEqual(['Cooking', 'Wine', 'Garden']);
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true });

  test('shows the text of a skill on a tap', async ({ page }) => {
    await openAnswer(page, SMALL_PHONE);
    await expect(card(page, 'Cooking').getByText('Pick a skill.')).toBeVisible();

    await skill(page, /^Bread,/).tap();
    await expect(deck(page).getByText('Sourdough 2/5.')).toBeVisible();

    await skill(page, /^Sourdough,/).tap();
    await expect(deck(page).getByText(LONG_TEXT)).toBeVisible();
  });
});
