/**
 * The admin routes of the LLM (src/routes/llmRoute/index.ts), served by Express and called with fetch,
 * with the LLM controller mocked: knowledge base update and test answer.
 */
import { describe, expect, it, vi } from 'vitest';

import type { HttpResponse } from '../../../test/helpers/httpServer.ts';

import { TEST_SETTINGS } from '../../../test/helpers/fakeSettings.ts';
import { ADMIN_AUTHORIZATION, useRouter } from '../../../test/helpers/httpServer.ts';
import {
  createPrompt,
  getKnowledges,
  getLlmResponse,
  populateKnowledgeBase,
} from '../../controllers/llmController/index.ts';
import * as settingController from '../../controllers/settingController/index.ts';
import { logError } from '../../utils/logger/index.ts';
import routerLLM from './index.ts';

vi.mock('../../controllers/llmController/index.ts', () => ({
  createPrompt: vi.fn((knowledges: { knowledgeText: string }[], question: string) =>
    Promise.resolve(`prompt[${knowledges.map((k) => k.knowledgeText).join(',')}|${question}]`),
  ),
  getKnowledges: vi.fn(() =>
    Promise.resolve({ knowledges: [{ distance: 0.25, knowledgeText: 'fact' }], totalTokens: 2 }),
  ),
  getLlmResponse: vi.fn(() => Promise.resolve({ response: 'answer', totalTokens: 10 })),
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
    const result = { created: 1, deleted: 2, deleteSkipped: false, errors: 0, totalTokens: 5, updated: 3 };
    vi.mocked(populateKnowledgeBase).mockResolvedValueOnce(result);

    const response = await post('/populate_knowledges', { deleteMissing: true, knowledges: [{ key: 'a', text: 'A' }] });

    expect(await response.json()).toStrictEqual({ message: 'success', result });
  });

  it('answers deleteSkipped when an entry failed and the deletes were skipped', async () => {
    const result = { created: 0, deleted: 0, deleteSkipped: true, errors: 1, totalTokens: 0, updated: 0 };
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

  it('answers with the settings by default, the distance of each knowledge, and the tokens of the embedding and of the answer', async () => {
    const response = await ask('question=Who%20is%20Robin%3F');

    expect(await response.json()).toStrictEqual({
      knowledges: [{ distance: 0.25, knowledgeText: 'fact' }],
      message: 'success',
      model: 'openai:gpt-6-luna',
      prompt: 'prompt[fact|Who is Robin?]',
      response: 'answer',
      tokens: 12,
    });
    // undefined: getKnowledges reads the settings itself
    expect(vi.mocked(getKnowledges).mock.calls[0]?.[0]).toStrictEqual({
      maxDistance: undefined,
      question: 'Who is Robin?',
      resultCount: undefined,
    });
    expect(createPrompt).toHaveBeenCalledWith(
      [{ distance: 0.25, knowledgeText: 'fact' }],
      'Who is Robin?',
      TEST_SETTINGS.LLM_PROMPT,
    );
    expect(getLlmResponse).toHaveBeenCalledWith('prompt[fact|Who is Robin?]', 'Who is Robin?', 'test', [], {
      model: 'openai:gpt-6-luna',
    });
  });

  it('takes the knowledge count and maximum distance, the prompt and the model from the query', async () => {
    await ask('question=hi&knowledgeCount=3&knowledgeMaxDistance=0.4&prompt=P&model=anthropic:other-model');

    expect(getKnowledges).toHaveBeenCalledWith({ maxDistance: 0.4, question: 'hi', resultCount: 3 });
    expect(createPrompt).toHaveBeenCalledWith(expect.any(Array), 'hi', 'P');
    expect(getLlmResponse).toHaveBeenCalledWith(expect.any(String), 'hi', 'test', [], {
      model: 'anthropic:other-model',
    });
  });

  it('passes undefined for empty parameters, and an explicit 0 maximum distance, which turns the filter off', async () => {
    await ask('question=hi&knowledgeCount=&knowledgeMaxDistance=0');

    expect(vi.mocked(getKnowledges).mock.calls[0]?.[0]).toStrictEqual({
      maxDistance: 0,
      question: 'hi',
      resultCount: undefined,
    });
  });

  it('passes undefined for an empty or blank maximum distance, so that the setting applies', async () => {
    await ask('question=hi&knowledgeMaxDistance=');
    await ask('question=hi&knowledgeMaxDistance=%20');

    expect(vi.mocked(getKnowledges).mock.calls.map(([options]) => options.maxDistance)).toStrictEqual([
      undefined,
      undefined,
    ]);
  });

  it.each(['abc', '-1'])('answers 400 for the knowledgeMaxDistance %s', async (value) => {
    const response = await ask(`question=hi&knowledgeMaxDistance=${value}`);

    expect(response.status).toBe(400);
    expect(await response.json()).toStrictEqual({
      error: 'Invalid knowledgeMaxDistance, a number from 0 (no filter)',
      message: 'error',
    });
    expect(getKnowledges).not.toHaveBeenCalled();
  });

  it.each(['0', 'abc', '-2', '1.5'])('answers 400 for the knowledgeCount %s', async (value) => {
    const response = await ask(`question=hi&knowledgeCount=${value}`);

    expect(response.status).toBe(400);
    expect(await response.json()).toStrictEqual({
      error: 'Invalid knowledgeCount, a positive integer',
      message: 'error',
    });
    expect(getKnowledges).not.toHaveBeenCalled();
  });

  it('answers 500 when the settings cannot be read, before the try of the route', async () => {
    vi.spyOn(settingController, 'getSettings').mockRejectedValueOnce(new Error('Mongo down'));

    const response = await ask('question=hi');

    expect(response.status).toBe(500);
  });

  it('answers 500 when the LLM fails', async () => {
    vi.mocked(getLlmResponse).mockRejectedValueOnce(new Error('timeout'));

    const response = await ask('question=hi');

    expect(response.status).toBe(500);
    expect(await response.json()).toStrictEqual({ error: 'timeout', message: 'error' });
  });
});
