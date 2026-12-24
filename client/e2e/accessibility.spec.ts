/** What axe finds wrong for a visitor who cannot see, point or tell two colors apart, in each state of the page. */
import type { Page } from '@playwright/test';

import { AxeBuilder } from '@axe-core/playwright';
import { expect } from '@playwright/test';

import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';

import type { FakeApi } from './helpers/fakeApi.ts';

import { DENSE_TIMELINE, DENSE_TIMELINE_NOW } from '../test/helpers/denseTimeline.ts';
import { DATE, serverLlmText } from '../test/helpers/textMessages.ts';
import { chat, reply } from './helpers/chatPage.ts';
import { expectFront, startDeckApi } from './helpers/deck.ts';
import { openPage, startFormApi } from './helpers/formApi.ts';
import { DESKTOP, openAnswer, startLayoutApi } from './helpers/layoutApi.ts';
import { test } from './helpers/test.ts';

const TITLE = 'Acme Robotics';
const EVENT: TimelineEvent = {
  captures: ['http://pictures.test/1.svg', 'http://pictures.test/2.svg'],
  id: 'acme',
  projectLink: 'https://www.acme.test/robots',
  skills: [
    { id: 'react', name: 'React', text: 'The dashboard of the robots.', usageRatio: 0.7 },
    { id: 'figma', name: 'Figma' },
  ],
  start: '2020-01-01T00:00:00.000Z',
  text: 'Alex built fictional robots. '.repeat(30),
  title: TITLE,
};

const RULES = `# Rules of the harbor

Write to the [harbor master](https://harbor.test), or :intent-link[ask the robot]{input="Ask" autoSend=true}.

### Boats

1. A boat that comes back **first** says so
   - by \`radio\`
   - with a flag

> The red buoy is on the left.

\`\`\`
const boat = createBoat({ sails: 3, color: "red", harbor: "north", captain: "Alex", crew: ["Sam", "Lou", "Max"] });
\`\`\``;

const MESSAGE = { date: DATE, id: 'answer' };
const startEventApi = () => startLayoutApi({ ...MESSAGE, content: EVENT, type: 'EVENT' });

const openDetail = async (page: Page) => {
  await openAnswer(page, DESKTOP);
  await page.getByRole('button', { name: `Read more: ${TITLE}` }).click();
  await expect(page.getByRole('dialog', { exact: true, name: TITLE })).toBeVisible();
};

/** Each state of the page: the server that it needs, and the way to it. */
const STATES: Record<string, { api: () => Promise<FakeApi>; open: (page: Page) => Promise<void> }> = {
  'a form with errors': {
    api: startFormApi,
    open: async (page) => {
      await openPage(page);
      await reply(page, 'Write to Eden').click();
      await page.getByRole('button', { exact: true, name: 'Send' }).click();
      await expect(page.getByRole('alert')).toHaveCount(3);
    },
  },
  'a page that sends nothing': {
    api: startFormApi,
    open: async (page) => {
      await page.goto('/?incognito=true');
      await expect(page.getByText('Read only: nothing is sent.')).toBeVisible();
    },
  },
  'a written answer': {
    api: () => startLayoutApi(serverLlmText('answer', RULES)),
    open: async (page) => {
      await openAnswer(page, DESKTOP);
      await page.getByRole('button', { name: 'Written by an AI' }).click();
      await expect(chat(page).getByText('Eden does not guarantee')).toBeVisible();
    },
  },
  'the detail of an event': { api: startEventApi, open: openDetail },
  'the menu': {
    api: startFormApi,
    open: async (page) => {
      await openPage(page);
      await page.getByRole('button', { name: 'Menu' }).click();
      await expect(page.getByRole('menu')).toBeVisible();
    },
  },
  'the skills': {
    api: startDeckApi,
    open: async (page) => {
      await openAnswer(page, DESKTOP);
      await expectFront(page, 'Cooking');
    },
  },
  'the timeline': {
    api: () => startLayoutApi({ ...MESSAGE, content: { events: DENSE_TIMELINE }, type: 'TIMELINE' }),
    open: async (page) => {
      await page.clock.setFixedTime(DENSE_TIMELINE_NOW);
      await openAnswer(page, DESKTOP);
      await expect(page.getByRole('region', { name: 'Career, most recent first' })).toBeVisible();
    },
  },
  'the viewer of the captures': {
    api: startEventApi,
    open: async (page) => {
      await openDetail(page);
      await page.getByRole('dialog').getByRole('button', { name: 'Enlarge capture 1 of 2' }).click();
      await expect(page.getByRole('dialog', { name: `${TITLE}, captures` })).toBeVisible();
    },
  },
  'the welcome': { api: startFormApi, open: openPage },
};

/**
 * The head and its room are drawings, and axe measures no contrast in front of one: the text gets the plain color that it
 * has under it beside the head. headContrast.spec.ts measures the text that stands over the room.
 */
const PLAIN_GROUND = `
  canvas { display: none !important; }
  #chat-container { background: var(--ground) !important; }
  #chat-container > div::before { content: none !important; }
`;

let api: FakeApi | undefined;

test.skip(({ browserName }) => browserName !== 'chromium', 'axe reads the page, which is the same in every browser');

test.afterEach(async () => {
  await api?.close();
});

for (const [name, state] of Object.entries(STATES))
  test(`leaves nothing to axe in ${name}`, async ({ page }) => {
    api = await state.api();
    await state.open(page);
    await page.addStyleTag({ content: PLAIN_GROUND });

    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme });
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map(({ help, nodes }) => ({ help, nodes: nodes.map(({ html }) => html) }))).toStrictEqual([]);
    }
  });
