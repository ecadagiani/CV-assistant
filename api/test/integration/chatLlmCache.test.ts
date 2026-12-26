/**
 * The semantic cache: it keeps the answers of the LLM, and gives one again to a close question once the admin has approved
 * it. The same question always finds its own cache here (see helpers/fakeVectorStore.ts).
 */
import { beforeEach, describe, expect, it } from 'vitest';

import { PAYLOADS } from '#resources/constants/payloads.ts';
import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { INPUT_TYPE, MODEL_SIZE, RESPONSE_TYPE } from '../../src/constants.ts';
import { KnowledgeModel } from '../../src/models/knowledge.ts';
import { SemanticCacheModel } from '../../src/models/semanticCache.ts';
import { useChatServer } from './helpers/chatServer.ts';
import { useTestDatabase } from './helpers/database.ts';
import { scriptLlm, streamChat } from './helpers/fakeChatProvider.ts';
import { EXACT_TEXT_ONLY, HOBBIES } from './helpers/knowledgeBase.ts';
import { approveCache, createCache } from './helpers/semanticCache.ts';
import { changeSetting } from './helpers/settings.ts';
import { ask, connectVisitor } from './helpers/visitor.ts';

useTestDatabase();
useChatServer();

beforeEach(async () => {
  await changeSetting('LLM_SEMANTIC_CACHE_MAX_DISTANCE', EXACT_TEXT_ONLY); // never the cache of another test
});

describe('an answer of the LLM', () => {
  it('should enter the cache, unapproved, when the question is a new one', async () => {
    const visitor = await connectVisitor();
    await changeSetting('LLM_LARGE_MODEL', 'openai:large-test');
    const question = 'Does Robin like fictional mountains?';
    scriptLlm({ texts: ['Robin ', 'loves them.'] });

    const { saved } = await ask(visitor, question);

    const cache = await SemanticCacheModel.findOne({ question }).lean();
    expect(cache).toMatchObject({
      isVerified: false,
      model: 'openai:large-test',
      modelSize: MODEL_SIZE.LARGE,
      responses: [{ language: 'en', response: 'Robin loves them.' }],
      shouldUseCache: false,
    });
    expect(saved).toMatchObject({ generated: true, semanticCache: cache?._id, semanticCacheCreated: true });
  });

  it('should not replace the one of the cache when nobody has approved it yet', async () => {
    const question = 'Which jazz quartet would Robin pick?';
    scriptLlm({ texts: ['Robin ', 'loves them.'] }, { texts: ['Robin ', 'still loves them.'] });
    await ask(await connectVisitor(), question);

    const { saved } = await ask(await connectVisitor(), question);

    expect(streamChat).toHaveBeenCalledTimes(2);
    const cache = await SemanticCacheModel.findOne({ question }).lean();
    expect(cache?.responses).toMatchObject([{ language: 'en', response: 'Robin loves them.' }]);
    expect(saved).toMatchObject({ generated: true, semanticCache: cache?._id, semanticCacheCreated: false });
    // Characterization: the cache records the questions that led to it, but not the same one asked again
    expect(cache?.queries).toHaveLength(1);
  });

  it('should not enter a cache that is approved for another language', async () => {
    const question = 'Who owns zebu?';
    scriptLlm({ texts: ['Robin en a un.'] });
    await ask(await connectVisitor({ language: 'fr' }), question);
    await approveCache(question);
    const approved = await SemanticCacheModel.findOne({ question }).lean();

    for (const text of ['Robin does.', 'Still Robin.']) {
      scriptLlm({ texts: [text] });
      const { answer, saved } = await ask(await connectVisitor({ language: 'en' }), question);

      // the cache is verified, not this answer
      const responses = [{ content: { isVerified: false, text }, type: RESPONSE_TYPE.LLM_RESPONSE }];
      expect(answer.responses).toMatchObject(responses);
      expect(saved).toMatchObject({
        generated: true,
        responses,
        semanticCache: approved?._id,
        semanticCacheCreated: false,
      });
    }

    expect(streamChat).toHaveBeenCalledTimes(3);
    expect(approved?.responses).toMatchObject([{ language: 'fr', response: 'Robin en a un.' }]);
    expect(await SemanticCacheModel.findOne({ question }).lean()).toStrictEqual(approved);
  });
});

describe('an approved answer', () => {
  it('should be given again without the LLM', async () => {
    const question = 'Buy xylophones by kayak?';
    scriptLlm({ texts: ['Robin ', 'loves them.'] });
    await ask(await connectVisitor(), question);
    await approveCache(question);

    const { answer, saved } = await ask(await connectVisitor(), question);

    expect(streamChat).toHaveBeenCalledOnce(); // for the first visitor
    expect(answer.responses).toMatchObject([
      { content: { isVerified: true, text: 'Robin loves them.' }, type: RESPONSE_TYPE.LLM_RESPONSE },
    ]);
    expect(answer).not.toHaveProperty('completesResponseId'); // it completes no streamed text
    expect(saved).toMatchObject({
      generated: false,
      responseId: RESPONSE_ID.R_LLM,
      semanticCacheCreated: false,
      tokens: { completion: 0, embedding: 4 }, // the fake embeddings cost a token a word
    });
  });

  it('should come at once, with the layouts, the replies and the knowledge entries of the first time', async () => {
    await changeSetting('LLM_KNOWLEDGE_MAX_DISTANCE', EXACT_TEXT_ONLY);
    const question = 'zz zzzz zzz'; // close to no entry: the only one comes from the search
    scriptLlm(
      { calls: [{ input: { query: HOBBIES }, name: 'search_knowledge' }] },
      {
        calls: [
          { input: { categories: ['reward'] }, name: 'show_timeline' },
          { input: { replies: [{ text: 'And at work?' }, { button: 'PDF_CV' }] }, name: 'suggest_replies' },
        ],
        texts: ['Robin ', 'won one.'],
      },
    );
    const { saved: firstSaved } = await ask(await connectVisitor(), question);
    await approveCache(question);

    const { answer, saved, start, stream } = await ask(await connectVisitor(), question);

    expect(streamChat).toHaveBeenCalledTimes(2); // for the first visitor
    expect(start).toBeUndefined();
    expect(stream).toStrictEqual([]);
    expect(answer).toMatchObject({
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
    expect(saved.toolCalls).toStrictEqual(firstSaved.toolCalls);
    const hobbies = await KnowledgeModel.findOne({ key: 'hobbies' });
    expect(saved.knowledges.map(String)).toStrictEqual([String(hobbies?._id)]);
  });

  it('should open the contact form again when it opened it the first time', async () => {
    const question = 'May I write to Robin?';
    // the cache holds the call without its input: Mongoose leaves out an empty object
    scriptLlm({ calls: [{ input: {}, name: 'show_contact_form' }], texts: ['Yes, here.'] });
    await ask(await connectVisitor(), question);
    await approveCache(question);

    const { answer } = await ask(await connectVisitor(), question);

    expect(streamChat).toHaveBeenCalledOnce(); // for the first visitor
    expect(answer).toMatchObject({ buttons: [], input: { type: INPUT_TYPE.CONTACT_SIMPLE } });
  });

  it('should be given even when it was stored before the LLM had tools', async () => {
    const question = 'Is this entry an old one?';
    const cache = await createCache(question, 'It is.');
    // the raw collection: the model would write the default values of the fields that it lacks
    await SemanticCacheModel.collection.updateOne(
      { _id: cache._id },
      {
        $set: { shouldUseCache: true },
        $unset: { 'responses.0.searchedKnowledges': '', 'responses.0.toolCalls': '' },
      },
    );

    const { answer, saved } = await ask(await connectVisitor(), question);

    expect(answer.responses).toMatchObject([{ content: { text: 'It is.' }, type: RESPONSE_TYPE.LLM_RESPONSE }]);
    expect(answer.buttons).toHaveLength(3);
    expect(saved.toolCalls).toStrictEqual([]);
  });
});
