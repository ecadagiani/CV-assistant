import { describe, expect, it, vi } from 'vitest';

import { LlmLimiterModel } from '../../models/llmLimiter.ts';
import { getSettings } from '../settingController/index.ts';
import { getModelFromLimiter } from './limiter.ts';

describe('getModelFromLimiter', () => {
  it.each([
    { expected: { model: 'openai:large', modelSize: 'LARGE' }, largeModelCount: 1, slimModelCount: 0 },
    { expected: { model: 'openai:large', modelSize: 'LARGE' }, largeModelCount: 1, slimModelCount: 3 },
    { expected: { model: 'openai:slim', modelSize: 'SLIM' }, largeModelCount: 2, slimModelCount: 2 },
    { expected: undefined, largeModelCount: 2, slimModelCount: 3 },
  ])(
    'should allow $expected.modelSize when $largeModelCount of 2 large answers and $slimModelCount of 3 slim ones are used',
    async ({ expected, largeModelCount, slimModelCount }) => {
      vi.mocked(getSettings).mockResolvedValue({ LLM_LARGE_MODEL: 'openai:large', LLM_SLIM_MODEL: 'openai:slim' });
      const limiter = new LlmLimiterModel({ largeModelCount, largeModelLimit: 2, slimModelCount, slimModelLimit: 3 });

      expect(await getModelFromLimiter(limiter)).toStrictEqual(expected);
    },
  );

  it('should allow the slim model when the admin emptied the setting of the large one', async () => {
    vi.mocked(getSettings).mockResolvedValue({ LLM_LARGE_MODEL: '', LLM_SLIM_MODEL: 'openai:slim' });
    const limiter = new LlmLimiterModel({ largeModelLimit: 2, slimModelLimit: 3 });

    expect(await getModelFromLimiter(limiter)).toStrictEqual({ model: 'openai:slim', modelSize: 'SLIM' });
  });

  it('should allow no model when the admin emptied both settings', async () => {
    vi.mocked(getSettings).mockResolvedValue({ LLM_LARGE_MODEL: '', LLM_SLIM_MODEL: '' });
    const limiter = new LlmLimiterModel({ largeModelLimit: 2, slimModelLimit: 3 });

    expect(await getModelFromLimiter(limiter)).toBeUndefined();
  });
});
