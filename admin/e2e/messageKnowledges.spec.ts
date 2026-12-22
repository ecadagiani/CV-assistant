/**
 * The page of a message that the LLM answered: the knowledges retrieved for its question.
 */
import { fakeId, FALLBACK_COUNT } from './fakeData.ts';
import { expect, openSignedIn, test } from './fixtures.ts';

test('links an LLM message to the knowledges retrieved for its question', async ({ page }) => {
  // the first message after the fallbacks
  await openSignedIn(page, `#/messages/${fakeId(3, FALLBACK_COUNT)}`);

  for (const id of [fakeId(4, 0), fakeId(4, 1)]) {
    await expect(page.getByRole('link', { exact: true, name: id })).toHaveAttribute('href', `#/knowledges/${id}`);
  }
});
