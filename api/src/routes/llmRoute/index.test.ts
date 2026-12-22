/**
 * The admin routes of the LLM (src/routes/llmRoute/index.ts), served by Express and called with fetch,
 * with the LLM controller mocked: knowledge base update and test answer.
 */
import { describe, expect, it, vi } from 'vitest';

import type { HttpResponse } from '../../../test/helpers/httpServer.ts';

import { TEST_SETTINGS } from '../../../test/helpers/fakeSettings.ts';
import { ADMIN_AUTHORIZATION, useRouter } from '../../../test/helpers/httpServer.ts';
import { answerTestQuestion, populateKnowledgeBase } from '../../controllers/llmController/index.ts';
import * as settingController from '../../controllers/settingController/index.ts';
import { logError } from '../../utils/logger/index.ts';
import routerLLM from './index.ts';

const { ANSWER } = vi.hoisted(() => ({
  ANSWER: {
    knowledges: [{ distance: 0.25, knowledgeId: 'fact-id', knowledgeText: 'fact' }],
    previousKnowledges: [],
    prompt: 'the prompt',
    response: 'answer',
    searchedKnowledges: [],
    tokens: 12,
    toolCalls: [{ input: { query: 'Robin' }, name: 'search_knowledge' }],
  },
}));
vi.mock('../../controllers/llmController/index.ts', () => ({
  answerTestQuestion: vi.fn(() => Promise.resolve(ANSWER)),
  populateKnowledgeBase: vi.fn(() => Promise.resolve({ created: 1 })),
}));

const request = useRouter(routerLLM, '/llm');
const auth = { authorization: ADMIN_AUTHORIZATION };

function post(path: string, body?: unknown): Promise<HttpResponse> {
  return request(path, {
    body: JSON.stringify(body ?? {}),
    headers: { ...auth, 'content-type': 'application/json' },
    method: 'POST',
  });
}

describe('the LLM routes', () => {
  it.each([
    ['POST', '/populate_knowledges'],
    ['GET', '/response?question=hi'],
  ])('refuse %s %s without the admin credentials', async (method, path) => {
    expect((await request(path, { method })).status).toBe(401);
  });
});

describe('POST /llm/populate_knowledges', () => {
  it.each([[undefined], [[]], ['not a list']])('answers 400 for the knowledges %o', async (knowledges) => {
    const response = await post('/populate_knowledges', { knowledges });

    expect(response.status).toBe(400);
    expect(await response.json()).toStrictEqual({ error: 'Invalid knowledges', message: 'error' });
  });

  it('answers 400 for a request without a JSON body, which Express 5 leaves undefined', async () => {
    const response = await request('/populate_knowledges', { headers: auth, method: 'POST' });

    expect(response.status).toBe(400);
    expect(await response.json()).toStrictEqual({ error: 'Invalid knowledges', message: 'error' });
  });

  it('answers 400 with the index of a knowledge without key or text', async () => {
    const response = await post('/populate_knowledges', {
      knowledges: [{ key: 'a', text: 'A' }, { key: 'b' }],
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toStrictEqual({ error: 'Invalid knowledge, at index: 1', message: 'error' });
    expect(populateKnowledgeBase).not.toHaveBeenCalled();
  });

  it('adds the knowledges, without update nor new embedding by default', async () => {
    const knowledges = [{ key: 'a', text: 'A' }];

    const response = await post('/populate_knowledges', { knowledges });

    expect(await response.json()).toStrictEqual({ message: 'success', result: { created: 1 } });
    expect(populateKnowledgeBase).toHaveBeenCalledWith(knowledges, {
      deleteMissing: false,
      forceEmbedding: false,
      updateIfTextChanged: false,
    });
  });

  it('passes updateIfTextChanged, forceEmbedding and deleteMissing', async () => {
    await post('/populate_knowledges', {
      deleteMissing: true,
      forceEmbedding: true,
      knowledges: [{ key: 'a', text: 'A' }],
      updateIfTextChanged: true,
    });

    expect(populateKnowledgeBase).toHaveBeenCalledWith(expect.any(Array), {
      deleteMissing: true,
      forceEmbedding: true,
      updateIfTextChanged: true,
    });
  });

  it('passes deleteMissing false as it is', async () => {
    await post('/populate_knowledges', { deleteMissing: false, knowledges: [{ key: 'a', text: 'A' }] });

    expect(populateKnowledgeBase).toHaveBeenCalledWith(
      expect.any(Array),
      expect.objectContaining({ deleteMissing: false }),
    );
  });

  it.each([['true'], ['false'], [1], [null]])('answers 400 for the deleteMissing %o', async (deleteMissing) => {
    const response = await post('/populate_knowledges', { deleteMissing, knowledges: [{ key: 'a', text: 'A' }] });

    expect(response.status).toBe(400);
    expect(await response.json()).toStrictEqual({
      error: 'Invalid deleteMissing, a boolean expected',
      message: 'error',
    });
    expect(populateKnowledgeBase).not.toHaveBeenCalled();
  });

  it('answers with the counts of the update, deleted included', async () => {
    const result = {
      created: 1,
      deleted: 2,
      deletedOrphanVectors: 4,
      deleteSkipped: false,
      errors: 0,
      totalTokens: 5,
      updated: 3,
    };
    vi.mocked(populateKnowledgeBase).mockResolvedValueOnce(result);

    const response = await post('/populate_knowledges', { deleteMissing: true, knowledges: [{ key: 'a', text: 'A' }] });

    expect(await response.json()).toStrictEqual({ message: 'success', result });
  });

  it('answers deleteSkipped when an entry failed and the deletes were skipped', async () => {
    const result = {
      created: 0,
      deleted: 0,
      deletedOrphanVectors: 0,
      deleteSkipped: true,
      errors: 1,
      totalTokens: 0,
      updated: 0,
    };
    vi.mocked(populateKnowledgeBase).mockResolvedValueOnce(result);

    const response = await post('/populate_knowledges', { deleteMissing: true, knowledges: [{ key: 'a', text: 'A' }] });

    expect(response.status).toBe(200);
    expect(await response.json()).toStrictEqual({ message: 'success', result });
  });

  it('answers 500 and logs the error when the update fails', async () => {
    vi.mocked(populateKnowledgeBase).mockRejectedValueOnce(new Error('Redis down'));

    const response = await post('/populate_knowledges', { knowledges: [{ key: 'a', text: 'A' }] });

    expect(response.status).toBe(500);
    expect(await response.json()).toStrictEqual({ error: 'Redis down', message: 'error' });
    expect(logError).toHaveBeenCalled();
  });
});

describe('GET /llm/response', () => {
  function ask(query: string): Promise<HttpResponse> {
    return request(`/response?${query}`, { headers: auth });
  }

  it('answers 400 without a question', async () => {
    const response = await ask('');

    expect(response.status).toBe(400);
    expect(await response.json()).toStrictEqual({ error: 'Invalid text', message: 'error' });
  });

  it('answers with what the answer rests on, from the settings and without history by default', async () => {
    const response = await ask('question=Who%20is%20Robin%3F');

    expect(await response.json()).toStrictEqual({ ...ANSWER, message: 'success', model: 'openai:gpt-6-luna' });
    expect(answerTestQuestion).toHaveBeenCalledWith('Who is Robin?', {
      history: [],
      // undefined: getKnowledges reads the settings itself
      knowledgeQuery: { maxDistance: undefined, resultCount: undefined },
      model: 'openai:gpt-6-luna',
      promptTemplate: TEST_SETTINGS.LLM_PROMPT,
    });
  });

  it('takes the history, the knowledge options, the prompt and the model from the query', async () => {
    const history = [{ assistant: 'Hiking.', user: 'His hobbies?' }];
    const query = new URLSearchParams({
      history: JSON.stringify(history),
      knowledgeCount: '3',
      knowledgeMaxDistance: '0.4',
      model: 'anthropic:other-model',
      prompt: 'P',
      question: 'Why?',
    });

    await ask(query.toString());

    expect(answerTestQuestion).toHaveBeenCalledWith('Why?', {
      history,
      knowledgeQuery: { maxDistance: 0.4, resultCount: 3 },
      model: 'anthropic:other-model',
      promptTemplate: 'P',
    });
  });

  it.each([
    ['knowledgeMaxDistance=-1', 'Invalid knowledgeMaxDistance, a number of 0 or more (0 turns the filter off)'],
    ['knowledgeCount=0', 'Invalid knowledgeCount, a positive integer'],
    ['knowledgeCount=1&knowledgeCount=2', 'Invalid knowledgeCount, a positive integer'],
    ['history=nothing', 'Invalid history, the JSON of a list of { "user", "assistant" } texts'],
  ])('answers 400 for %s, which the parsers of the query refuse', async (parameter, error) => {
    const response = await ask(`question=hi&${parameter}`);

    expect(response.status).toBe(400);
    expect(await response.json()).toStrictEqual({ error, message: 'error' });
    expect(answerTestQuestion).not.toHaveBeenCalled();
  });

  it('answers 500 when the settings cannot be read, before the try of the route', async () => {
    vi.spyOn(settingController, 'getSettings').mockRejectedValueOnce(new Error('Mongo down'));

    const response = await ask('question=hi');

    expect(response.status).toBe(500);
  });

  it('answers 500 when the LLM fails', async () => {
    vi.mocked(answerTestQuestion).mockRejectedValueOnce(new Error('timeout'));

    const response = await ask('question=hi');

    expect(response.status).toBe(500);
    expect(await response.json()).toStrictEqual({ error: 'timeout', message: 'error' });
  });
});
