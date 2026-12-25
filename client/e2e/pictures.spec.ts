/** The pictures of an answer: they load late, fail or move, and the text around them stays in place. */
import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { ServerMessage } from '@cv-assistant/contract/payloads.ts';

import type { FakeApi } from './helpers/fakeApi.ts';

import { DATE, serverText } from '../test/helpers/textMessages.ts';
import { ask, boxOf, chat, suggestedReply } from './helpers/chatPage.ts';
import { SKILLS_BUTTON, startFakeApi } from './helpers/fakeApi.ts';
import { holdRequests, PICTURES, servePictures } from './helpers/network.ts';
import { readPixels } from './helpers/pixels.ts';
import { waitForScrollEnd } from './helpers/scroll.ts';
import { testWith } from './helpers/test.ts';

const BOAT = { alt: 'A boat', height: 600, src: 'http://pictures.test/boat.svg', width: 800 };
const BOAT_WITHOUT_SIZE = { alt: BOAT.alt, src: BOAT.src };
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600"/></svg>';
/** Twice as tall as it is wide: its top half is red, the other one blue. */
const RED_THEN_BLUE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="800"><rect width="400" height="400" fill="red"/><rect y="400" width="400" height="400" fill="blue"/></svg>`;
/** An animation of one pixel: red, then blue, 50 ms each, in a loop. */
const GIF = Buffer.concat([
  Buffer.from('GIF89a'),
  Buffer.from('01000100800000ff00000000ff', 'hex'),
  Buffer.from('21ff0b', 'hex'),
  Buffer.from('NETSCAPE2.0'),
  Buffer.from('0301000000', 'hex'),
  Buffer.from('21f90404050000002c000000000100010000020244010021f90404050000002c00000000010001000002024c01003b', 'hex'),
]);

const imageMessage = (content: Extract<ServerMessage, { type: 'IMAGE' }>['content']): ServerMessage => ({
  content,
  date: DATE,
  id: 'picture',
  type: 'IMAGE',
});
const TEXT_BELOW = serverText('after', 'This boat is old.');

const test = testWith(() =>
  startFakeApi({
    init: (socket) => {
      socket.sendResponses({ buttons: [], responses: [serverText('init', 'Hello.')] });
    },
  }),
);

/** Opens the page and asks a question, which gets this answer. */
async function askForPicture(page: Page, api: FakeApi, answer: ServerMessage[]) {
  api.handlers.userMessage = (_message, socket) => {
    socket.sendResponses({ buttons: [SKILLS_BUTTON], responses: answer });
  };
  // not until the load event: Firefox holds it until the pictures are there
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(chat(page).getByText('Hello.')).toBeVisible();
  await ask(page, 'Show me a boat');
  await expect(suggestedReply(page, 'Skills')).toBeVisible();
}

/** The picture, which is a button that enlarges it. */
const boat = (page: Page) => chat(page).getByRole('button', { name: 'A boat, enlarge' });

/** Waits until the picture is there. Not by its natural size: reading it while a picture arrives crashes Firefox. */
const expectLoaded = (page: Page) => expect(chat(page).locator('[aria-hidden] > i')).toHaveCount(0);

/** Where the picture and the text below it are, once the chat has stopped scrolling. */
async function readPlaces(page: Page) {
  await waitForScrollEnd(page);
  return Promise.all([
    chat(page).getByRole('button').last().boundingBox(),
    chat(page).getByText('This boat is old.').boundingBox(),
  ]);
}

test('keeps the frame of a picture that fails to load, and loads it again when the visitor asks', async ({
  api,
  page,
}) => {
  let requestCount = 0;
  await page.route(PICTURES, async (route) => {
    requestCount += 1;
    await route.fulfill(requestCount === 1 ? { status: 500 } : { body: SVG, contentType: 'image/svg+xml' });
  });
  const releasePicture = await holdRequests(page, PICTURES);
  await askForPicture(page, api, [imageMessage(BOAT), TEXT_BELOW]);
  await expect(boat(page)).toBeVisible();
  const places = await readPlaces(page);

  releasePicture();
  await expect(chat(page).getByText('The picture could not be loaded.')).toBeVisible();
  expect(await readPlaces(page)).toStrictEqual(places);

  await chat(page).getByRole('button', { name: 'Try again' }).click();
  await expect(boat(page)).toBeVisible();
  await expectLoaded(page);
  expect(await readPlaces(page)).toStrictEqual(places);
  expect(requestCount).toBe(2);
});

for (const [name, message] of [
  ['a picture without its size', imageMessage(BOAT_WITHOUT_SIZE)],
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
  test(`moves nothing when ${name} loads late`, async ({ api, page }) => {
    await servePictures(page, SVG);
    const releasePicture = await holdRequests(page, PICTURES);
    await askForPicture(page, api, [message, TEXT_BELOW]);
    const places = await readPlaces(page);

    releasePicture();

    await expectLoaded(page);
    expect(await readPlaces(page)).toStrictEqual(places);
  });
}

test('fills its frame with the top of a picture that comes without its size', async ({ api, page }) => {
  await servePictures(page, RED_THEN_BLUE_SVG);

  await askForPicture(page, api, [imageMessage(BOAT_WITHOUT_SIZE), TEXT_BELOW]);
  await expectLoaded(page);
  await waitForScrollEnd(page);

  const { bottom, right, x: left, y: top } = await boxOf(boat(page));
  const { colorAt } = await readPixels(page);
  for (const x of [left + 4, right - 4])
    for (const y of [top + 4, bottom - 4]) expect(colorAt(Math.round(x), Math.round(y))).toStrictEqual([255, 0, 0]);
});

test('shows the whole width of a wide picture on a narrow page', async ({ api, page }) => {
  await page.setViewportSize({ height: 640, width: 320 });
  await servePictures(page, SVG);

  await askForPicture(page, api, [imageMessage({ ...BOAT, height: 300 }), TEXT_BELOW]);
  await expectLoaded(page);

  const picture = await boat(page).locator('img').boundingBox();
  expect(picture?.width).toBe((await boat(page).boundingBox())?.width);
});

/**
 * Counts the different images that a picture shows in about a second. The wait grows each time: at the pace of the
 * animation, every screenshot would show the same image.
 */
async function countImages(picture: Locator) {
  const images = new Set<string>();
  for (let wait = 10; wait < 130; wait += 10) {
    images.add((await picture.screenshot()).toString('base64'));
    await picture.page().waitForTimeout(wait);
  }
  return images.size;
}

test('keeps an animated picture still until the visitor plays it, in the answer and enlarged', async ({
  api,
  page,
}) => {
  await servePictures(page, GIF, 'image/gif');
  await askForPicture(page, api, [
    imageMessage({ alt: 'A flag', height: 300, src: 'http://pictures.test/flag.gif', width: 400 }),
  ]);

  const expectPlayedOnDemand = async (frame: Locator, picture: Locator) => {
    const playButton = frame.getByRole('button', { name: 'Play' });
    await expect(playButton).toBeEnabled();
    await playButton.hover();
    expect(await countImages(picture)).toBe(1);

    await playButton.click();
    await expect(frame.getByRole('button', { name: 'Stop' })).toBeVisible();
    expect(await countImages(picture)).toBeGreaterThan(1);

    await frame.getByRole('button', { name: 'Stop' }).click();
    expect(await countImages(picture)).toBe(1);
  };

  const flag = chat(page).getByRole('button', { name: 'A flag, enlarge' });
  await expectPlayedOnDemand(chat(page), flag);

  await flag.click();
  const viewer = page.getByRole('dialog', { name: 'A flag' });
  await expectPlayedOnDemand(viewer, viewer.getByRole('img', { name: 'A flag' }));
});
