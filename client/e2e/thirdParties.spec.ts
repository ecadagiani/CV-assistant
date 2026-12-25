/** The privacy of a visitor: the page loads nothing from another company, not even a font. */
import { expect } from '@playwright/test';

import { serverText } from '../test/helpers/textMessages.ts';
import { chat } from './helpers/chatPage.ts';
import { startFakeApi } from './helpers/fakeApi.ts';
import { CLIENT_PORT, FAKE_API_PORT } from './helpers/ports.ts';
import { testWith } from './helpers/test.ts';

const GREETING = 'Hello, I am the assistant of Alex Martin.';

const test = testWith(() =>
  startFakeApi({
    init: (socket) => {
      socket.sendResponses({ input: { data: {}, type: 'DEFAULT' }, responses: [serverText('init', GREETING)] });
    },
  }),
);

test('talks to no other host than the site and its API', async ({ page }) => {
  const hosts = new Set<string>();
  page.on('request', (request) => {
    const { host, protocol } = new URL(request.url());
    if (protocol.startsWith('http')) hosts.add(host);
  });

  await page.goto('/');
  await expect(chat(page).getByText(GREETING)).toBeVisible();
  await page.waitForLoadState('networkidle');

  expect([...hosts].sort()).toStrictEqual([CLIENT_PORT, FAKE_API_PORT].map((port) => `localhost:${String(port)}`));
});
