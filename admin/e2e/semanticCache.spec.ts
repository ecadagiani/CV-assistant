/** The page of a semantic cache. */
import { fakeId } from './helpers/fakeData.ts';
import { expect, openSignedIn, test } from './helpers/fixtures.ts';

test('shows the tools that the LLM called for a cached answer, and links the knowledge entries it searched for', async ({
  api,
  page,
}) => {
  const cacheId = fakeId('semantic-caches', 0);
  const knowledgeId = fakeId('knowledges', 0);
  const toolCalls = [{ input: { categories: ['reward'] }, name: 'show_timeline' }];
  api.db['semantic-caches'] = [
    { _id: cacheId, responses: [{ response: 'Robin won one.', searchedKnowledges: [knowledgeId], toolCalls }] },
  ];
  await openSignedIn(page, `#/semantic-caches/${cacheId}`);

  await expect(page.getByText('Robin won one.').first()).toBeVisible();
  await expect(page.getByText(/^\[\s*\{\s*"input": \{\s*"categories": \[\s*"reward"\s*\]\s*\}/)).toBeVisible();
  await expect(page.getByRole('link', { exact: true, name: knowledgeId })).toHaveAttribute(
    'href',
    `#/knowledges/${knowledgeId}`,
  );
});
