/** The page of a message that the LLM answered. */
import { fakeId } from './helpers/fakeData.ts';
import { expect, openSignedIn, test } from './helpers/fixtures.ts';

const MESSAGE_ID = fakeId('messages', 0);

test('links the knowledge entries retrieved for the question', async ({ api, page }) => {
  const knowledges = [fakeId('knowledges', 0), fakeId('knowledges', 1)];
  api.db.messages = [{ _id: MESSAGE_ID, knowledges }];
  await openSignedIn(page, `#/messages/${MESSAGE_ID}`);

  for (const id of knowledges) {
    await expect(page.getByRole('link', { exact: true, name: id })).toHaveAttribute('href', `#/knowledges/${id}`);
  }
});

test('shows the tools that the LLM called, with their input', async ({ api, page }) => {
  const toolCalls = [{ input: { query: 'Robin climbs' }, name: 'search_knowledge' }];
  api.db.messages = [{ _id: MESSAGE_ID, toolCalls }];
  await openSignedIn(page, `#/messages/${MESSAGE_ID}`);

  await expect(page.getByText('Tool calls')).toBeVisible();
  // from its opening bracket: the JSON of the whole message, below, holds the calls too
  await expect(
    page.getByText(/^\[\s*\{\s*"input": \{\s*"query": "Robin climbs"\s*\},\s*"name": "search_knowledge"/),
  ).toBeVisible();
});
