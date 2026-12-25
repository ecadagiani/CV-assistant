import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';

import { fakeMessage } from '../../../test/helpers/chatFakes.ts';
import { SETTINGS } from '../../../test/helpers/fakeSettings.ts';
import { getSettings } from '../settingController/index.ts';
import { getKnowledgesByIds } from './knowledgeSearch.ts';
import { getPreviousKnowledges } from './previousKnowledges.ts';

vi.mock('./knowledgeSearch.ts', () => ({ getKnowledgesByIds: vi.fn(() => Promise.resolve([])) }));

const CLIMBING = new Types.ObjectId('0000000000000000000000f1');
const HIKING = new Types.ObjectId('0000000000000000000000f2');
const COOKING = new Types.ObjectId('0000000000000000000000f3');

describe('getPreviousKnowledges', () => {
  it('should give the entries of the most recent answer first, each answer from its closest entry', async () => {
    const messages = [
      fakeMessage({ knowledges: [CLIMBING], responseId: 'R_LLM' }),
      fakeMessage({ knowledges: [COOKING, HIKING], responseId: 'R_LLM' }),
    ];

    await getPreviousKnowledges(messages, []);

    expect(getKnowledgesByIds).toHaveBeenCalledExactlyOnceWith([
      '0000000000000000000000f3',
      '0000000000000000000000f2',
      '0000000000000000000000f1',
    ]);
  });

  it('should give an entry once when two answers share it', async () => {
    const messages = [
      fakeMessage({ knowledges: [CLIMBING, HIKING], responseId: 'R_LLM' }),
      fakeMessage({ knowledges: [HIKING], responseId: 'R_LLM' }),
    ];

    await getPreviousKnowledges(messages, []);

    expect(getKnowledgesByIds).toHaveBeenCalledExactlyOnceWith([
      '0000000000000000000000f2',
      '0000000000000000000000f1',
    ]);
  });

  it('should leave out an entry when the question already found it', async () => {
    const messages = [fakeMessage({ knowledges: [CLIMBING, HIKING], responseId: 'R_LLM' })];

    await getPreviousKnowledges(messages, [
      { knowledgeId: '0000000000000000000000f1', knowledgeText: 'Robin climbs.' },
    ]);

    expect(getKnowledgesByIds).toHaveBeenCalledExactlyOnceWith(['0000000000000000000000f2']);
  });

  it('should read only the last LLM_KNOWLEDGE_PREVIOUS_ANSWERS_MAX answers that found an entry', async () => {
    vi.mocked(getSettings).mockResolvedValue({ ...SETTINGS, LLM_KNOWLEDGE_PREVIOUS_ANSWERS_MAX: 2 });
    const messages = [
      fakeMessage({ knowledges: [CLIMBING], responseId: 'R_LLM' }),
      fakeMessage({ knowledges: [HIKING], responseId: 'R_LLM' }),
      fakeMessage({ knowledges: [], responseId: 'R_LLM' }),
      fakeMessage({ knowledges: [COOKING], responseId: 'R_LLM' }),
    ];

    await getPreviousKnowledges(messages, []);

    expect(getKnowledgesByIds).toHaveBeenCalledExactlyOnceWith([
      '0000000000000000000000f3',
      '0000000000000000000000f2',
    ]);
  });

  it('should take only the LLM_KNOWLEDGE_COUNT_PER_PREVIOUS_ANSWER closest entries of an answer', async () => {
    vi.mocked(getSettings).mockResolvedValue({ ...SETTINGS, LLM_KNOWLEDGE_COUNT_PER_PREVIOUS_ANSWER: 1 });
    const messages = [fakeMessage({ knowledges: [CLIMBING, HIKING], responseId: 'R_LLM' })];

    await getPreviousKnowledges(messages, []);

    expect(getKnowledgesByIds).toHaveBeenCalledExactlyOnceWith(['0000000000000000000000f1']);
  });

  it.each(['R_ERROR', 'R_LLM_TIMEOUT'])('should skip a question when it got %s', async (responseId) => {
    const messages = [fakeMessage({ knowledges: [CLIMBING], responseId })];

    await getPreviousKnowledges(messages, []);

    expect(getKnowledgesByIds).toHaveBeenCalledExactlyOnceWith([]);
  });

  it.each(['LLM_KNOWLEDGE_COUNT_PER_PREVIOUS_ANSWER', 'LLM_KNOWLEDGE_PREVIOUS_ANSWERS_MAX'])(
    'should give no entry when %s is 0',
    async (setting) => {
      vi.mocked(getSettings).mockResolvedValue({ ...SETTINGS, [setting]: 0 });
      const messages = [fakeMessage({ knowledges: [CLIMBING], responseId: 'R_LLM' })];

      await getPreviousKnowledges(messages, []);

      expect(getKnowledgesByIds).toHaveBeenCalledExactlyOnceWith([]);
    },
  );
});
