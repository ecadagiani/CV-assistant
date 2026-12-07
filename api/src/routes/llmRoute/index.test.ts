/**
 * The admin routes of the LLM (src/routes/llmRoute/index.js), served by Express and called with fetch,
 * with the LLM controller mocked: knowledge base update, test answer and fine-tune file.
 */
import { describe, expect, it, vi } from 'vitest';

import { TEST_SETTINGS } from '../../../test/helpers/fakeSettings.ts';
import { ADMIN_AUTHORIZATION, type HttpResponse, useRouter } from '../../../test/helpers/httpServer.ts';
import {
  createPrompt,
  getKnowledges,
  getLlmResponse,
  populateKnowledgeBase,
} from '../../controllers/llmController/index.js';
import { logError } from '../../utils/logger/index.js';
import routerLLM from './index.js';

vi.mock('../../controllers/llmController/index.js', () => ({
  createPrompt: vi.fn((knowledges: { knowledgeText: string }[], question: string) =>
    Promise.resolve(`prompt[${knowledges.map((k) => k.knowledgeText).join(',')}|${question}]`),
  ),
  getKnowledges: vi.fn(() => Promise.resolve({ knowledges: [{ knowledgeText: 'fact' }], totalTokens: 2 })),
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
    ['POST', '/get_finetune'],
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
      forceEmbedding: false,
      updateIfTextChanged: false,
    });
  });

  it('passes updateIfTextChanged and forceEmbedding', async () => {
    await post('/populate_knowledges', {
      forceEmbedding: true,
      knowledges: [{ key: 'a', text: 'A' }],
      updateIfTextChanged: true,
    });

    expect(populateKnowledgeBase).toHaveBeenCalledWith(expect.any(Array), {
      forceEmbedding: true,
      updateIfTextChanged: true,
    });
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

  it('answers with the settings by default, and the tokens of the embedding and of the answer', async () => {
    const response = await ask('question=Who%20is%20Robin%3F');

    expect(await response.json()).toStrictEqual({
      knowledges: [{ knowledgeText: 'fact' }],
      message: 'success',
      model: 'openai:test-slim-model',
      prompt: 'prompt[fact|Who is Robin?]',
      response: 'answer',
      tokens: 12,
    });
    expect(getKnowledges).toHaveBeenCalledWith({
      question: 'Who is Robin?',
      resultCount: TEST_SETTINGS['LLM_KNOWLEDGE_COUNT'],
    });
    expect(createPrompt).toHaveBeenCalledWith([{ knowledgeText: 'fact' }], 'Who is Robin?', TEST_SETTINGS.LLM_PROMPT);
    expect(getLlmResponse).toHaveBeenCalledWith('prompt[fact|Who is Robin?]', 'Who is Robin?', 'test', [], {
      model: 'openai:test-slim-model',
    });
  });

  it('takes the knowledge count, the prompt and the model from the query', async () => {
    await ask('question=hi&knowledgeCount=3&prompt=P&model=anthropic:other-model');

    expect(getKnowledges).toHaveBeenCalledWith({ question: 'hi', resultCount: 3 });
    expect(createPrompt).toHaveBeenCalledWith(expect.any(Array), 'hi', 'P');
    expect(getLlmResponse).toHaveBeenCalledWith(expect.any(String), 'hi', 'test', [], {
      model: 'anthropic:other-model',
    });
  });

  it('answers 500 when the LLM fails', async () => {
    vi.mocked(getLlmResponse).mockRejectedValueOnce(new Error('timeout'));

    const response = await ask('question=hi');

    expect(response.status).toBe(500);
    expect(await response.json()).toStrictEqual({ error: 'timeout', message: 'error' });
  });
});

describe('POST /llm/get_finetune', () => {
  it('sends a JSONL attachment, one conversation per line, with the prompt built from the knowledges', async () => {
    const response = await post('/get_finetune', { data: [{ assistant: 'Robin is fictional.', user: 'Who?' }] });

    expect(response.headers.get('content-disposition')).toBe('attachment; filename="fine_tune.jsonl"');
    expect(response.headers.get('content-type')).toMatch(/^application\/jsonl/);
    expect((await response.text()).split('\n').map((line) => JSON.parse(line) as unknown)).toStrictEqual([
      {
        messages: [
          { content: 'prompt[fact|Who?]', role: 'system' },
          { content: 'Who?', role: 'user' },
          { content: 'Robin is fictional.', role: 'assistant' },
        ],
      },
    ]);
  });

  it('reads LLM/fine_tune.json of the resources without data', async () => {
    const response = await post('/get_finetune');

    expect((await response.text()).split('\n')).toHaveLength(2); // the two pairs of resources.fixtures
    expect(getKnowledges).toHaveBeenCalledWith({ question: 'Who is Robin?' });
  });

  it.each([
    [[], 'Invalid fineTuneData'],
    [[{ assistant: 'A', user: 'Q' }, { user: 'Q' }], 'Invalid fineTuneData, at index: 1'],
  ])('answers 400 for the data %o', async (data, error) => {
    const response = await post('/get_finetune', { data });

    expect(response.status).toBe(400);
    expect(await response.json()).toStrictEqual({ error, message: 'error' });
  });

  it('answers 500 when the knowledges cannot be read', async () => {
    vi.mocked(getKnowledges).mockRejectedValueOnce(new Error('Redis down'));

    const response = await post('/get_finetune', { data: [{ assistant: 'A', user: 'Q' }] });

    expect(response.status).toBe(500);
    expect(await response.json()).toStrictEqual({ error: 'Redis down', message: 'error' });
  });
});
