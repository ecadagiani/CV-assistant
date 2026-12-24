/** The page of a semantic cache. */
import { fakeId } from './helpers/fakeData.ts';
import { expect, openSignedIn, test } from './helpers/fixtures.ts';

test('shows the tools that the LLM called for a cached answer, and links the knowledges it searched for', async ({
  page,
}) => {
  await openSignedIn(page, `#/semantic-caches/${fakeId('semantic-caches', 0)}`);

  await expect(page.getByText('A sample cached answer').first()).toBeVisible();
  await expect(page.getByText(/^\[\s*\{\s*"input": \{\s*"categories": \[\s*"sample"\s*\]\s*\}/)).toBeVisible();
  await expect(page.getByRole('link', { exact: true, name: fakeId('knowledges', 0) })).toHaveAttribute(
    'href',
    `#/knowledges/${fakeId('knowledges', 0)}`,
  );
});
