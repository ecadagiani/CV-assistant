/**
 * An answer of the semantic cache over a real socket: it has the layouts, the replies and the knowledge of the first,
 * and only the languages approved in the admin.
 */
import { beforeEach, describe, expect, it } from 'vitest';

import { PAYLOADS } from '#resources/constants/payloads.ts';

import { INPUT_TYPE, RESPONSE_TYPE } from '../../src/constants.ts';
import { populateKnowledgeBase } from '../../src/controllers/llmController/knowledge.ts';
import { KnowledgeModel } from '../../src/models/knowledge.ts';
import { SemanticCacheModel } from '../../src/models/semanticCache.ts';
import { askLlm, askLlmTurns } from './helpers/askLlm.ts';
import { connectVisitor, useChatServer } from './helpers/chatClient.ts';
import { useTestDatabase } from './helpers/database.ts';
import { streamChat } from './helpers/fakeChatProvider.ts';
import { withSetting } from './helpers/liveSettings.ts';
import { newCache } from './helpers/semanticCache.ts';

useTestDatabase();
useChatServer();

const HOBBIES = 'Robin Example enjoys fictional hiking and board games.';

const makeUsable = (question: string) =>
  SemanticCacheModel.updateOne({ question }, { isVerified: true, shouldUseCache: true });

describe('cached answer of the LLM', () => {
  beforeEach(async () => {
    await populateKnowledgeBase([{ key: 'hobbies', text: HOBBIES }]);
  });

  it('displays the layouts, proposes the replies and hands over the entries searched for', async () => {
    // a text finds only the knowledge it repeats: the question of z letters finds none
    await withSetting('LLM_KNOWLEDGE_MAX_DISTANCE', 0.001, async () => {
      const question = 'zz zzzz zzz';
      const calls = [
        { input: { categories: ['reward'] }, name: 'show_timeline' },
        { input: { replies: [{ text: 'And at work?' }, { button: 'PDF_CV' }] }, name: 'suggest_replies' },
      ];
      const first = await askLlmTurns(await connectVisitor(), question, [
        { calls: [{ input: { query: HOBBIES }, name: 'search_knowledge' }] },
        { calls, texts: ['Robin ', 'won one.'] },
      ]);
      await makeUsable(question);
      streamChat.mockClear();

      const second = await askLlmTurns(await connectVisitor(), question);

      expect(streamChat).not.toHaveBeenCalled();
      // one event: nothing to stream
      expect(second.events).toHaveLength(1);
      expect(second.answer).toMatchObject({
        buttons: [
          { payload: PAYLOADS.CONTACT_SIMPLE },
          { text: { en: 'And at work?', fr: 'And at work?' } },
          { payload: PAYLOADS.PDF_CV },
        ],
        responses: [
          { content: { isVerified: true, text: 'Robin won one.' }, type: RESPONSE_TYPE.LLM_RESPONSE },
          { content: { events: [{ id: 'hackathon_award', kind: 'work' }] }, type: RESPONSE_TYPE.TIMELINE },
        ],
      });
      expect(second.saved.toObject().toolCalls).toStrictEqual(first.saved.toObject().toolCalls);
      const hobbies = await KnowledgeModel.findOne({ key: 'hobbies' });
      expect(second.saved.knowledges.map(String)).toStrictEqual([String(hobbies?._id)]);
    });
  });

  it('opens the contact form again, whose empty input the database does not store', async () => {
    const question = 'May I write to Robin?';
    const calls = [{ input: {}, name: 'show_contact_form' }];
    await askLlmTurns(await connectVisitor(), question, [{ calls, texts: ['Yes, here.'] }]);
    await makeUsable(question);
    streamChat.mockClear();

    const { answer } = await askLlmTurns(await connectVisitor(), question);

    expect(streamChat).not.toHaveBeenCalled();
    expect(answer).toMatchObject({ buttons: [], input: { type: INPUT_TYPE.CONTACT_SIMPLE } });
  });

  it('asks the LLM each time an approved entry has no answer in the language of the question', async () => {
    const question = 'Who owns zebu?';
    await askLlm(await connectVisitor({ language: 'fr' }), question, ['Robin en a un.']);
    await makeUsable(question);
    const approved = await SemanticCacheModel.findOne({ question }).lean();
    streamChat.mockClear();

    for (const text of ['Robin does.', 'Still Robin.']) {
      const { answer, saved } = await askLlm(await connectVisitor({ language: 'en' }), question, [text]);

      // the entry is verified, not this answer
      const responses = [{ content: { isVerified: false, text }, type: RESPONSE_TYPE.LLM_RESPONSE }];
      expect(answer.responses).toMatchObject(responses);
      expect(saved.toObject()).toMatchObject({
        generated: true,
        responses,
        semanticCache: approved?._id,
        semanticCacheCreated: false,
      });
    }

    expect(streamChat).toHaveBeenCalledTimes(2);
    expect(approved?.responses).toMatchObject([{ language: 'fr', response: 'Robin en a un.' }]);
    expect(await SemanticCacheModel.findOne({ question }).lean()).toStrictEqual(approved);
  });

  it('answers from an entry saved before the layouts existed', async () => {
    const question = 'Is this entry an old one?';
    const cache = await newCache(question, 'It is.');
    // through the collection: the model would write the defaults of the new fields
    await SemanticCacheModel.collection.updateOne(
      { _id: cache._id },
      {
        $set: { shouldUseCache: true },
        $unset: { 'responses.0.searchedKnowledges': '', 'responses.0.toolCalls': '' },
      },
    );

    const { answer, saved } = await askLlmTurns(await connectVisitor(), question);

    expect(answer.responses).toMatchObject([{ content: { text: 'It is.' }, type: RESPONSE_TYPE.LLM_RESPONSE }]);
    expect(answer.buttons).toHaveLength(3);
    expect(saved.toObject().toolCalls).toStrictEqual([]);
  });
});
