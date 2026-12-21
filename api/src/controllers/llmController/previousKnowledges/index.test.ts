/** getPreviousKnowledges, with the knowledge entries of MongoDB mocked. */
import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { MessageDocument } from '../../../models/message/index.ts';

import { TEST_SETTINGS } from '../../../../test/helpers/fakeSettings.ts';
import KnowledgeModel from '../../../models/knowledge/index.ts';
import { getPreviousKnowledges } from './index.ts';

/** Twenty entries, whose texts are 'K0' to 'K19'. */
const IDS = Array.from({ length: 20 }, () => new Types.ObjectId());

function ids(...indexes: number[]): Types.ObjectId[] {
  return IDS.filter((_id, index) => indexes.includes(index));
}

function answer(knowledges: Types.ObjectId[], responseId: string = RESPONSE_ID.R_LLM) {
  return { knowledges, responseId };
}

/** The texts found for a conversation with these previous messages, oldest first. */
async function previousTexts(messages: null | object[], current: Types.ObjectId[] = []) {
  // Only the fields read, not whole documents
  const conversation = { findPreviousMessagesNotEmpty: () => Promise.resolve(messages as MessageDocument[] | null) };
  const knowledges = await getPreviousKnowledges(conversation, { _id: new Types.ObjectId(), knowledges: current });
  return knowledges.map(({ knowledgeText }) => knowledgeText);
}

/** Runs the callback with another value for one of the two settings, then restores it. */
async function withSetting<Result>(
  key: 'LLM_KNOWLEDGE_COUNT_PER_PREVIOUS_ANSWER' | 'LLM_KNOWLEDGE_PREVIOUS_ANSWERS_MAX',
  value: number,
  callback: () => Promise<Result>,
): Promise<Result> {
  const previous = TEST_SETTINGS[key];
  TEST_SETTINGS[key] = value;
  try {
    return await callback();
  } finally {
    TEST_SETTINGS[key] = previous;
  }
}

/** MongoDB holds these entries, and returns them in this order whatever the ids asked. */
function storeEntries(stored: Types.ObjectId[]) {
  return vi
    .spyOn(KnowledgeModel, 'find')
    .mockResolvedValue(stored.map((_id) => new KnowledgeModel({ _id, text: `K${String(IDS.indexOf(_id))}` })));
}

beforeEach(() => {
  storeEntries(IDS);
});

describe('getPreviousKnowledges', () => {
  it('returns the entries of the most recent answer first, each answer from its closest entry', async () => {
    const texts = await previousTexts([answer([...ids(1), ...ids(0)]), answer([...ids(3), ...ids(2)])]);

    expect(texts).toStrictEqual(['K3', 'K2', 'K1', 'K0']);
  });

  it('repeats neither an entry of the current question nor one shared by two answers', async () => {
    const texts = await previousTexts([answer(ids(0, 1, 2)), answer(ids(1, 3))], ids(0));

    expect(texts).toStrictEqual(['K1', 'K3', 'K2']);
  });

  it('reads the last 3 answers that recorded an entry, by default', async () => {
    const texts = await previousTexts([
      answer(ids(0)),
      answer(ids(1)),
      answer(ids(2)),
      answer([]),
      answer([], RESPONSE_ID.R_SKILLS),
      answer(ids(3)),
    ]);

    expect(texts).toStrictEqual(['K3', 'K2', 'K1']);
  });

  it('takes the 10 closest entries of an answer, by default', async () => {
    expect(await previousTexts([answer(IDS)])).toStrictEqual(IDS.slice(0, 10).map((_id, index) => `K${String(index)}`));
  });

  it.each([RESPONSE_ID.R_ERROR, RESPONSE_ID.R_LLM_TIMEOUT])('skips a question answered by %s', async (responseId) => {
    expect(await previousTexts([answer(ids(0)), answer(ids(1), responseId)])).toStrictEqual(['K0']);
  });

  it('skips an entry deleted since', async () => {
    storeEntries(ids(0, 2));

    expect(await previousTexts([answer(ids(0, 1, 2))])).toStrictEqual(['K0', 'K2']);
  });

  it.each(['LLM_KNOWLEDGE_COUNT_PER_PREVIOUS_ANSWER', 'LLM_KNOWLEDGE_PREVIOUS_ANSWERS_MAX'] as const)(
    'returns nothing, without a query, when %s is 0',
    async (key) => {
      const findEntries = storeEntries(IDS);

      expect(await withSetting(key, 0, () => previousTexts([answer(ids(0))]))).toStrictEqual([]);
      expect(findEntries).not.toHaveBeenCalled();
    },
  );

  it('returns nothing for a new conversation', async () => {
    expect(await previousTexts(null)).toStrictEqual([]);
  });
});
