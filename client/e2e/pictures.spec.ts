/** The pictures of the answers, played against the real client: they come late, or not at all, and nothing moves. */
import type { Locator, Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { ServerMessage } from '@cv-assistant/contract/payloads.ts';

import type { FakeApi } from './fakeApi.ts';

import { ask, boxOf, chat, reply } from './chatPage.ts';
import { startFakeApi } from './fakeApi.ts';
import { readPixels } from './pixels.ts';
import { restingPlace } from './scroll.ts';

const DATE = '2026-12-07T10:00:00.000Z';
const BOAT = { alt: 'A boat', height: 600, src: 'http://pictures.test/boat.svg', width: 800 };
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600"/></svg>';
/** One pixel, red then blue, 50 ms each, again and again. */
const GIF = Buffer.concat([
  Buffer.from('GIF89a'),
  Buffer.from('01000100800000ff00000000ff', 'hex'),
  Buffer.from('21ff0b', 'hex'),
  Buffer.from('NETSCAPE2.0'),
  Buffer.from('0301000000', 'hex'),
  Buffer.from('21f90404050000002c000000000100010000020244010021f90404050000002c00000000010001000002024c01003b', 'hex'),
]);

const image = (content: Extract<ServerMessage, { type: 'IMAGE' }>['content']): ServerMessage => ({
  content,
  date: DATE,
  id: 'picture',
  type: 'IMAGE',
});
const AFTER: ServerMessage = { content: 'This boat is old.', date: DATE, id: 'after', type: 'TEXT_RESPONSE' };

let api: FakeApi;
let answers: ServerMessage[];

test.beforeEach(async () => {
  api = await startFakeApi({
    init: (socket) => {
      socket.sendResponses({ buttons: [], responses: [{ ...AFTER, content: 'Hello.', id: 'init' }] });
    },
    start: () => ({ conversationId: 'conversation-1', responses: [], userId: 'user-1' }),
    userMessage: (_message, socket) => {
      socket.sendResponses({ buttons: [{ text: { en: 'Skills', fr: 'Skills' } }], responses: answers });
    },
  });
});

test.afterEach(async () => {
  await api.close();
});

async function askForPicture(page: Page) {
  // not until the load event: Firefox holds it for the pictures
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(chat(page).getByText('Hello.')).toBeVisible();
  await ask(page, 'Show me a boat');
  await expect(reply(page, 'Skills')).toBeVisible();
}

/** Waits until the picture is there. Not by its natural size: reading it while a picture arrives crashes Firefox. */
const expectLoaded = (page: Page) => expect(chat(page).locator('[aria-hidden] > i')).toHaveCount(0);

/** Where the picture and the message under it stand, once the chat no longer scrolls. */
async function places(page: Page) {
  await restingPlace(page);
  return Promise.all([
    chat(page).getByRole('button').last().boundingBox(),
    chat(page).getByText('This boat is old.').boundingBox(),
  ]);
}

test('keeps the frame of a picture that fails, and loads it again when the visitor asks', async ({ page }) => {
  let requests = 0;
  const { promise: isAnswered, resolve: answer } = Promise.withResolvers<undefined>();
  await page.route('http://pictures.test/**', async (route) => {
    requests += 1;
    await isAnswered;
    await route.fulfill(requests === 1 ? { status: 500 } : { body: SVG, contentType: 'image/svg+xml' });
  });
  answers = [image(BOAT), AFTER];
  await askForPicture(page);
  await expect(chat(page).getByRole('button', { name: 'A boat, enlarge' })).toBeVisible();
  const before = await places(page);

  answer(undefined);
  await expect(chat(page).getByText('The picture could not be loaded.')).toBeVisible();
  expect(await places(page)).toStrictEqual(before);

  await chat(page).getByRole('button', { name: 'Try again' }).click();
  await expect(chat(page).getByRole('button', { name: 'A boat, enlarge' })).toBeVisible();
  await expectLoaded(page);
  expect(await places(page)).toStrictEqual(before);
  expect(requests).toBe(2);
});

for (const [name, answer] of [
  ['a picture without its size', image({ alt: BOAT.alt, src: BOAT.src })],
  [
    'a text with a picture',
    {
      content: { picture: BOAT.src, pictureAlt: BOAT.alt, text: 'Here is a boat.' },
      date: DATE,
      id: 'picture',
      type: 'TEXT_WITH_IMAGE',
    },
  ],
] as const) {
  test(`moves nothing when ${name} loads late`, async ({ page }) => {
    const { promise: isAnswered, resolve: send } = Promise.withResolvers<undefined>();
    await page.route('http://pictures.test/**', async (route) => {
      await isAnswered;
      await route.fulfill({ body: SVG, contentType: 'image/svg+xml' });
    });
    answers = [answer, AFTER];
    await askForPicture(page);
    const before = await places(page);

    send(undefined);
    await expectLoaded(page);
    expect(await places(page)).toStrictEqual(before);
  });
}

test('fills its frame with the top of a picture that comes without its size', async ({ page }) => {
  // twice as high as it is wide: red on its top half, blue under it
  const body = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="800"><rect width="400" height="400" fill="red"/><rect y="400" width="400" height="400" fill="blue"/></svg>`;
  await page.route('http://pictures.test/**', (route) => route.fulfill({ body, contentType: 'image/svg+xml' }));
  answers = [image({ alt: BOAT.alt, src: BOAT.src }), AFTER];
  await askForPicture(page);
  await expectLoaded(page);
  await restingPlace(page);

  const { bottom, right, x: left, y: top } = await boxOf(chat(page).getByRole('button', { name: 'A boat, enlarge' }));
  const { colorAt } = await readPixels(page);
  for (const x of [left + 4, right - 4])
    for (const y of [top + 4, bottom - 4]) expect(colorAt(Math.round(x), Math.round(y))).toStrictEqual([255, 0, 0]);
});

test('keeps a wide picture whole in its frame on a narrow page', async ({ page }) => {
  await page.setViewportSize({ height: 640, width: 320 });
  await page.route('http://pictures.test/**', (route) => route.fulfill({ body: SVG, contentType: 'image/svg+xml' }));
  answers = [image({ ...BOAT, height: 300 }), AFTER];
  await askForPicture(page);
  await expectLoaded(page);

  const frame = chat(page).getByRole('button', { name: 'A boat, enlarge' });
  const picture = await frame.locator('img').boundingBox();
  expect(picture?.width).toBe((await frame.boundingBox())?.width);
});

/** How many different pictures the visitor sees in a second. Never at the pace of the animation: it would look still. */
async function countImages(picture: Locator) {
  const images = new Set<string>();
  for (let wait = 10; wait < 130; wait += 10) {
    images.add((await picture.screenshot()).toString('base64'));
    await picture.page().waitForTimeout(wait);
  }
  return images.size;
}

test('keeps an animated picture still until the visitor plays it, in the answer and over the page', async ({
  page,
}) => {
  await page.route('http://pictures.test/**', (route) => route.fulfill({ body: GIF, contentType: 'image/gif' }));
  answers = [image({ alt: 'A flag', height: 300, src: 'http://pictures.test/flag.gif', width: 400 })];
  await askForPicture(page);

  const expectPlayedOnDemand = async (frame: Locator, picture: Locator) => {
    const play = frame.getByRole('button', { name: 'Play' });
    await expect(play).toBeEnabled();
    await play.hover();
    expect(await countImages(picture)).toBe(1);

    await play.click();
    await expect(frame.getByRole('button', { name: 'Stop' })).toBeVisible();
    expect(await countImages(picture)).toBeGreaterThan(1);

    await frame.getByRole('button', { name: 'Stop' }).click();
    expect(await countImages(picture)).toBe(1);
  };

  const enlarge = chat(page).getByRole('button', { name: 'A flag, enlarge' });
  await expectPlayedOnDemand(chat(page), enlarge);

  await enlarge.click();
  const viewer = page.getByRole('dialog', { name: 'A flag' });
  await expectPlayedOnDemand(viewer, viewer.getByRole('img', { name: 'A flag' }));
});
