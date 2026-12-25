/** What axe finds in each state of the page, for a visitor who cannot see, point, or tell two colors apart. */
import type { Page } from '@playwright/test';

import { AxeBuilder } from '@axe-core/playwright';
import { expect } from '@playwright/test';

import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';

import type { FakeApi } from './helpers/fakeApi.ts';

import { DATE, serverLlmText } from '../test/helpers/textMessages.ts';
import { chat, menuButton, openPage, sendButton, suggestedReply } from './helpers/chatPage.ts';
import { DENSE_TIMELINE_NOW, startTimelineApi, timeline } from './helpers/denseTimeline.ts';
import { startFormApi } from './helpers/formApi.ts';
import { DESKTOP, openAnswer, startOneAnswerApi } from './helpers/oneAnswerApi.ts';
import { expectFront, startDeckApi } from './helpers/skillDeck.ts';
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
const startEventApi = () => startOneAnswerApi({ content: EVENT, date: DATE, id: 'answer', type: 'EVENT' });

const openDetail = async (page: Page) => {
  await openAnswer(page, DESKTOP);
  await page.getByRole('button', { name: `Read more: ${TITLE}` }).click();
  await expect(page.getByRole('dialog', { exact: true, name: TITLE })).toBeVisible();
};

/** A title, links, two levels of list, a quote and a long line of code. */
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

type State = { open: (page: Page) => Promise<void>; startApi: () => Promise<FakeApi> };

const STATES: Record<string, State> = {
  'a form with errors': {
    open: async (page) => {
      await openPage(page);
      await suggestedReply(page, 'Write to Eden').click();
      await sendButton(page).click();
      await expect(page.getByRole('alert')).toHaveCount(3);
    },
    startApi: startFormApi,
  },
  'a read-only page': {
    open: async (page) => {
      await page.goto('/?incognito=true');
      await expect(page.getByText('Read only: nothing is sent.')).toBeVisible();
    },
    startApi: startFormApi,
  },
  'a written answer': {
    open: async (page) => {
      await openAnswer(page, DESKTOP);
      await page.getByRole('button', { name: 'Written by an AI' }).click();
      await expect(chat(page).getByText('Eden does not guarantee')).toBeVisible();
    },
    startApi: () => startOneAnswerApi(serverLlmText('answer', RULES)),
  },
  'the detail of an event': { open: openDetail, startApi: startEventApi },
  'the menu': {
    open: async (page) => {
      await openPage(page);
      await menuButton(page).click();
      await expect(page.getByRole('menu')).toBeVisible();
    },
    startApi: startFormApi,
  },
  'the skills': {
    open: async (page) => {
      await openAnswer(page, DESKTOP);
      await expectFront(page, 'Cooking');
    },
    startApi: startDeckApi,
  },
  'the timeline': {
    open: async (page) => {
      await page.clock.setFixedTime(DENSE_TIMELINE_NOW);
      await openAnswer(page, DESKTOP);
      await expect(timeline(page)).toBeVisible();
    },
    startApi: startTimelineApi,
  },
  'the viewer of the screenshots': {
    open: async (page) => {
      await openDetail(page);
      await page.getByRole('dialog').getByRole('button', { name: 'Enlarge screenshot 1 of 2' }).click();
      await expect(page.getByRole('dialog', { name: `${TITLE}, screenshots` })).toBeVisible();
    },
    startApi: startEventApi,
  },
  'the welcome': { open: openPage, startApi: startFormApi },
};

/**
 * axe measures no contrast in front of a drawing: here the text stands on the plain color that it has beside the head.
 * headContrast.spec.ts measures it in front of the room of the head.
 */
const PLAIN_GROUND = `
  canvas { display: none !important; }
  #chat-container { background: var(--ground) !important; }
  #chat-container > div::before { content: none !important; }
`;

let api: FakeApi | undefined;

test.skip(({ browserName }) => browserName !== 'chromium', 'axe reads the page, which is the same in every browser');

test.afterEach(async () => {
  await api?.close(); // a skipped test has none
});

for (const [name, { open, startApi }] of Object.entries(STATES))
  test(`has no axe violation in ${name}`, async ({ page }) => {
    api = await startApi();
    await open(page);
    await page.addStyleTag({ content: PLAIN_GROUND });

    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme });
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map(({ help, nodes }) => ({ help, nodes: nodes.map(({ html }) => html) }))).toStrictEqual([]);
    }
  });
