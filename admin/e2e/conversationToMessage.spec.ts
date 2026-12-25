/** The links between a conversation and its messages. */
import { fakeId } from './helpers/fakeData.ts';
import { expect, openSignedIn, test } from './helpers/fixtures.ts';

const CONVERSATION_ID = fakeId('conversations', 0);
const MESSAGE_ID = fakeId('messages', 1);
// a document without a name is titled by the end of its id
const CONVERSATION_TITLE = `Conversation …${CONVERSATION_ID.slice(-8)}`;
const MESSAGE_TITLE = `Message …${MESSAGE_ID.slice(-8)}`;

test('goes from a conversation to one of its messages, then back to the conversation', async ({ api, page }) => {
  api.db.conversations = [{ _id: CONVERSATION_ID, messages: [fakeId('messages', 0), MESSAGE_ID] }];
  api.db.messages = [
    { _id: fakeId('messages', 0), conversation: CONVERSATION_ID },
    { _id: MESSAGE_ID, conversation: CONVERSATION_ID, userMessage: { content: { text: 'Where does Robin climb?' } } },
  ];
  await openSignedIn(page, '#/conversations');
  await page.getByRole('link', { name: 'Show' }).click();

  await expect(page.getByRole('heading', { name: CONVERSATION_TITLE })).toBeVisible();
  const messageLinks = page.locator('main a[href^="#/messages/"]');
  await expect(messageLinks).toHaveCount(2);
  // a table cell names a message by the end of its id; the whole id is in its tooltip
  const messageLink = page.getByRole('link', { name: `…${MESSAGE_ID.slice(-8)}` });
  await expect(messageLink).toHaveAttribute('title', MESSAGE_ID);
  await messageLink.click();

  await expect(page).toHaveURL(`/admin/#/messages/${MESSAGE_ID}`);
  await expect(page.getByRole('heading', { name: MESSAGE_TITLE })).toBeVisible();
  await expect(page.getByText('Where does Robin climb?', { exact: true }).first()).toBeVisible();

  await page.getByRole('link', { exact: true, name: CONVERSATION_ID }).click();
  await expect(page).toHaveURL(`/admin/#/conversations/${CONVERSATION_ID}`);
  await expect(page.getByRole('heading', { name: CONVERSATION_TITLE })).toBeVisible();

  await page.goBack();
  await expect(page.getByRole('heading', { name: MESSAGE_TITLE })).toBeVisible();
});
