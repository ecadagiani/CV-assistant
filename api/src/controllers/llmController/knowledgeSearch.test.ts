import { describe, expect, it, vi } from 'vitest';

import { SETTINGS } from '../../../test/helpers/fakeSettings.ts';
import { findNearestDocuments } from '../../infra/redis/vectorDocuments.ts';
import { KnowledgeModel } from '../../models/knowledge.ts';
import { getSettings } from '../settingController/index.ts';
import { getEmbedding } from './embedding.ts';
import { findKnowledges, getKnowledges } from './knowledgeSearch.ts';

vi.mock('../../infra/redis/vectorDocuments.ts', () => ({
  findNearestDocuments: vi.fn(() =>
    Promise.resolve([
      { distance: 0.1, knowledgeId: '1', knowledgeText: 'Close.' },
      { distance: 0.3, knowledgeId: '2', knowledgeText: 'At the limit.' },
      { distance: 0.9, knowledgeId: '3', knowledgeText: 'Far.' },
    ]),
  ),
}));
vi.mock(import('./embedding.ts'), async (importOriginal) => ({
  ...(await importOriginal()),
  getEmbedding: vi.fn(() => Promise.resolve({ embedding: [0.5, 0.5], totalTokens: 3 })),
}));

describe('getKnowledges', () => {
  it('should give the closest entries with their distance', async () => {
    vi.mocked(getSettings).mockResolvedValue({ ...SETTINGS, LLM_KNOWLEDGE_MAX_DISTANCE: 0.3 });

    const { knowledges } = await getKnowledges({ question: 'Who?' });

    expect(knowledges).toStrictEqual([
      { distance: 0.1, knowledgeId: '1', knowledgeText: 'Close.' },
      { distance: 0.3, knowledgeId: '2', knowledgeText: 'At the limit.' },
    ]);
  });

  it('should count the tokens when it embeds the question', async () => {
    const { totalTokens } = await getKnowledges({ question: 'Who?' });

    expect(totalTokens).toBe(3);
  });

  it('should embed nothing when the question already has its embedding', async () => {
    const { totalTokens } = await getKnowledges({ questionEmbedding: [1, 0] });

    expect(totalTokens).toBe(0);
    expect(getEmbedding).not.toHaveBeenCalled();
    expect(findNearestDocuments).toHaveBeenCalledExactlyOnceWith([1, 0], expect.anything());
  });

  it('should ask Redis for LLM_KNOWLEDGE_COUNT entries when the caller gives no count', async () => {
    vi.mocked(getSettings).mockResolvedValue({ ...SETTINGS, LLM_KNOWLEDGE_COUNT: 12 });

    await getKnowledges({ questionEmbedding: [1, 0] });

    expect(findNearestDocuments).toHaveBeenCalledWith([1, 0], expect.objectContaining({ resultCount: 12 }));
  });

  it('should ask Redis for the count that the caller gives', async () => {
    await getKnowledges({ questionEmbedding: [1, 0], resultCount: 2 });

    expect(findNearestDocuments).toHaveBeenCalledWith([1, 0], expect.objectContaining({ resultCount: 2 }));
  });

  it.each([
    [0.05, []],
    [0.2, ['Close.']],
    [0, ['Close.', 'At the limit.', 'Far.']],
  ])('should use the maximum distance %d of the caller instead of the setting', async (maxDistance, texts) => {
    vi.mocked(getSettings).mockResolvedValue({ ...SETTINGS, LLM_KNOWLEDGE_MAX_DISTANCE: 0.3 });

    const { knowledges } = await getKnowledges({ maxDistance, questionEmbedding: [1, 0] });

    expect(knowledges.map(({ knowledgeText }) => knowledgeText)).toStrictEqual(texts);
  });

  it.each([0, '', null, 'not a number', -1])('should keep every entry when the setting is %j', async (setting) => {
    vi.mocked(getSettings).mockResolvedValue({ ...SETTINGS, LLM_KNOWLEDGE_MAX_DISTANCE: setting as number });

    const { knowledges } = await getKnowledges({ questionEmbedding: [1, 0] });

    expect(knowledges).toHaveLength(3);
  });

  it('should read the setting when the admin saved it as a text', async () => {
    vi.mocked(getSettings).mockResolvedValue({ ...SETTINGS, LLM_KNOWLEDGE_MAX_DISTANCE: '0.3' as unknown as number });

    const { knowledges } = await getKnowledges({ questionEmbedding: [1, 0] });

    expect(knowledges).toHaveLength(2);
  });
});

describe('findKnowledges', () => {
  it('should give the entries in the order of the ids, without those deleted since', async () => {
    vi.spyOn(KnowledgeModel, 'find').mockResolvedValue([
      new KnowledgeModel({ _id: '0000000000000000000000f1', text: 'Robin climbs.' }),
      new KnowledgeModel({ _id: '0000000000000000000000f3', text: 'Robin cooks.' }),
    ]);

    const entries = await findKnowledges([
      '0000000000000000000000f3',
      '0000000000000000000000f2',
      '0000000000000000000000f1',
    ]);

    expect(entries).toStrictEqual([
      { knowledgeId: '0000000000000000000000f3', knowledgeText: 'Robin cooks.' },
      { knowledgeId: '0000000000000000000000f1', knowledgeText: 'Robin climbs.' },
    ]);
  });

  it('should not ask MongoDB when there is no id', async () => {
    const find = vi.spyOn(KnowledgeModel, 'find');

    expect(await findKnowledges([])).toStrictEqual([]);
    expect(find).not.toHaveBeenCalled();
  });
});
