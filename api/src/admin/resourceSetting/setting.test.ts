/** The hooks of the AdminJS Setting resource after a change: the settings cache and the reindex of the embeddings. */
import { describe, expect, it, vi } from 'vitest';

import { reindexEmbeddings } from '../../controllers/llmController/reindex/index.ts';
import { clearSettingsCache } from '../../controllers/settingController/index.ts';
import SettingResource from './setting.ts';

vi.mock('../components.ts', () => ({ Components: {} }));
vi.mock(import('../../controllers/llmController/reindex/index.ts'), () => ({
  reindexEmbeddings: vi.fn(() => Promise.resolve({ knowledgeTokens: 0, semanticCacheTokens: 0 })),
}));
vi.mock(import('../../controllers/settingController/index.ts'), async () => {
  const fake = await import('../../../test/helpers/fakeSettings.ts');
  return { ...fake, clearSettingsCache: vi.fn() };
});

interface ActionResponse {
  record?: { params?: { key?: string } };
}
type AfterHook = (response: ActionResponse, request: { method: string }) => Promise<ActionResponse>;

const { actions } = SettingResource.options as unknown as {
  actions: Record<'delete' | 'edit' | 'new', { after: AfterHook }>;
};

function saved(key: string): ActionResponse {
  return { record: { params: { key } } };
}

describe('after a setting change', () => {
  it.each(['edit', 'new', 'delete'] as const)('empties the settings cache after %s', async (action) => {
    const response = saved('LLM_TIMEOUT');

    expect(await actions[action].after(response, { method: 'post' })).toBe(response);
    expect(clearSettingsCache).toHaveBeenCalledOnce();
    expect(reindexEmbeddings).not.toHaveBeenCalled();
  });

  it.each(['LLM_EMBEDDING_MODEL', 'LLM_EMBEDDING_SIZE'])('reindexes the embeddings when %s changes', async (key) => {
    await actions.edit.after(saved(key), { method: 'post' });

    expect(reindexEmbeddings).toHaveBeenCalledOnce();
  });

  it('does nothing when the form is only displayed', async () => {
    await actions.edit.after(saved('LLM_EMBEDDING_MODEL'), { method: 'get' });

    expect(clearSettingsCache).not.toHaveBeenCalled();
    expect(reindexEmbeddings).not.toHaveBeenCalled();
  });
});
