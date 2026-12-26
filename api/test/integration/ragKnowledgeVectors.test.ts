/**
 * The text that a sync of the knowledge base embeds: the one that MongoDB holds, because the admin may have edited it, and
 * not the one of the list.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getEmbedding } from '../../src/controllers/llmController/embedding.ts';
import { populateKnowledgeBase } from '../../src/controllers/llmController/knowledge.ts';
import { KnowledgeModel } from '../../src/models/knowledge.ts';
import { useTestDatabase } from './helpers/database.ts';
import { loseVector, storedVector } from './helpers/fakeVectorStore.ts';
import { deleteTestEntries } from './helpers/knowledgeBase.ts';
import { changeSetting } from './helpers/settings.ts';

useTestDatabase();

const LIST = [{ key: 'test_text', text: 'Text of the list.' }];

let entryId: unknown;

/** The text behind the vector of the entry. */
function embeddedText(): unknown {
  return storedVector('knowledges', entryId)?.['knowledgeText'];
}

describe('the vector of an entry that the admin has edited', () => {
  beforeEach(async () => {
    await changeSetting('LLM_EMBEDDING_MODEL', 'openai:embedding-test');
    await populateKnowledgeBase([{ key: 'test_text', text: 'Edited text.' }]);
    entryId = (await KnowledgeModel.findOne({ key: 'test_text' }))?._id;
    vi.mocked(getEmbedding).mockClear();
  });
  afterEach(deleteTestEntries);

  it('should be made from the edited text when Redis has lost it', async () => {
    loseVector('knowledges', entryId);

    expect(await populateKnowledgeBase(LIST)).toMatchObject({ errors: 0, updated: 0 });

    expect(embeddedText()).toBe('Edited text.');
    expect(getEmbedding).toHaveBeenCalledExactlyOnceWith('Edited text.', 'openai:embedding-test');
  });

  it('should be made from the edited text when forceEmbedding asks for a new one', async () => {
    await populateKnowledgeBase(LIST, { forceEmbedding: true });

    expect(embeddedText()).toBe('Edited text.');
    expect(getEmbedding).toHaveBeenCalledOnce();
  });

  it('should be made from the text of the list when updateIfTextChanged gives it to the entry', async () => {
    loseVector('knowledges', entryId);

    expect(await populateKnowledgeBase(LIST, { updateIfTextChanged: true })).toMatchObject({ updated: 1 });

    expect((await KnowledgeModel.findOne({ key: 'test_text' }))?.text).toBe('Text of the list.');
    expect(embeddedText()).toBe('Text of the list.');
  });

  it('should be made again, once, when MongoDB holds a newer text than Redis', async () => {
    await KnowledgeModel.updateOne({ key: 'test_text' }, { text: 'Newer text.' });

    await populateKnowledgeBase(LIST);
    expect(embeddedText()).toBe('Newer text.');

    await populateKnowledgeBase(LIST);
    expect(getEmbedding).toHaveBeenCalledOnce();
  });

  it('should be made by the next sync when the embedding of an update fails', async () => {
    vi.mocked(getEmbedding).mockRejectedValueOnce(new Error('Provider down'));

    expect(await populateKnowledgeBase(LIST, { updateIfTextChanged: true })).toMatchObject({ errors: 1, updated: 1 });
    expect(embeddedText()).toBe('Edited text.');

    expect(await populateKnowledgeBase(LIST, { updateIfTextChanged: true })).toMatchObject({ errors: 0, updated: 0 });
    expect(embeddedText()).toBe('Text of the list.');
  });

  it('should stay as it is, and count as an error, when the entry has lost its text', async () => {
    await KnowledgeModel.updateOne({ key: 'test_text' }, { $unset: { text: 1 } });

    expect(await populateKnowledgeBase(LIST)).toMatchObject({ errors: 1 });
    expect(embeddedText()).toBe('Edited text.');
  });
});
