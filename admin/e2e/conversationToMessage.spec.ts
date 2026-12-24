/**
 * From the list of conversations to one of them, to one of its messages, and back by the links between them.
 */
import { fakeId } from './helpers/fakeData.ts';
import { expect, openSignedIn, test } from './helpers/fixtures.ts';

// the newest conversation comes first; its messages are the 3rd, the 6th... of the database
const CONVERSATION_ID = fakeId(2, 2);
const MESSAGE_ID = fakeId(3, 2);
// a page without a natural name is titled by its singular and the end of its id
const CONVERSATION_TITLE = `Conversation …${CONVERSATION_ID.slice(-8)}`;
const MESSAGE_TITLE = `Message …${MESSAGE_ID.slice(-8)}`;

test('goes from a conversation to one of its messages, then back to the conversation', async ({ page }) => {
  await openSignedIn(page, '#/conversations');
  await page.locator('tbody tr').first().getByRole('link', { name: 'Show' }).click();

  await expect(page.getByRole('heading', { name: CONVERSATION_TITLE })).toBeVisible();
  const messageLinks = page.locator('main a[href^="#/messages/"]');
  await expect(messageLinks).toHaveCount(15);
  // a table cell names a message by the end of its id; the whole id is in its tooltip
  const messageLink = page.getByRole('link', { name: `…${MESSAGE_ID.slice(-8)}` });
  await expect(messageLink).toHaveAttribute('title', MESSAGE_ID);
  await messageLink.click();

  await expect(page).toHaveURL(`/admin/#/messages/${MESSAGE_ID}`);
  await expect(page.getByRole('heading', { name: MESSAGE_TITLE })).toBeVisible();
  await expect(page.getByText('Sample question number 2', { exact: true }).first()).toBeVisible();

  await page.getByRole('link', { exact: true, name: CONVERSATION_ID }).click();
  await expect(page).toHaveURL(`/admin/#/conversations/${CONVERSATION_ID}`);
  await expect(page.getByRole('heading', { name: CONVERSATION_TITLE })).toBeVisible();

  await page.goBack();
  await expect(page.getByRole('heading', { name: MESSAGE_TITLE })).toBeVisible();
});
