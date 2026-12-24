/**
 * The page of a message that the LLM answered: the knowledges of its question, and the tools the LLM called.
 */
import { fakeId, FALLBACK_COUNT } from './helpers/fakeData.ts';
import { expect, openSignedIn, test } from './helpers/fixtures.ts';

// the first message after the fallbacks
const LLM_MESSAGE = `#/messages/${fakeId(3, FALLBACK_COUNT)}`;

test('links an LLM message to the knowledges retrieved for its question', async ({ page }) => {
  await openSignedIn(page, LLM_MESSAGE);

  for (const id of [fakeId(4, 0), fakeId(4, 1)]) {
    await expect(page.getByRole('link', { exact: true, name: id })).toHaveAttribute('href', `#/knowledges/${id}`);
  }
});

test('shows the tools that the LLM called, with their input', async ({ page }) => {
  await openSignedIn(page, LLM_MESSAGE);

  await expect(page.getByText('Tool calls')).toBeVisible();
  // from its opening bracket: the JSON of the whole message, below, holds the calls too
  await expect(
    page.getByText(/^\[\s*\{\s*"input": \{\s*"query": "A sample search"\s*\},\s*"name": "search_knowledge"/),
  ).toBeVisible();
});
