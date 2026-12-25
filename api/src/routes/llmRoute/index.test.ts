/** The LLM routes, called over HTTP with their controllers mocked. */
import { describe, expect, it, vi } from 'vitest';

import { SETTINGS } from '../../../test/helpers/fakeSettings.ts';
import { ADMIN_AUTHORIZATION, useRouter } from '../../../test/helpers/httpServer.ts';
import { populateKnowledgeBase } from '../../controllers/llmController/knowledge.ts';
import { answerTestQuestion } from '../../controllers/llmController/testAnswer.ts';
import { getSettings } from '../../controllers/settingController/index.ts';
import { llmRouter } from './index.ts';

vi.mock('../../controllers/llmController/knowledge.ts', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  populateKnowledgeBase: vi.fn(() =>
    Promise.resolve({
      created: 1,
      deleted: 0,
      deletedOrphanVectors: 0,
      deleteSkipped: false,
      errors: 0,
      totalTokens: 5,
      updated: 0,
    }),
  ),
}));
vi.mock('../../controllers/llmController/testAnswer.ts', () => ({
  answerTestQuestion: vi.fn(() =>
    Promise.resolve({
      knowledges: [{ distance: 0.25, knowledgeId: '1', knowledgeText: 'Robin hikes.' }],
      previousKnowledges: [],
      prompt: 'The prompt.',
      response: 'He hikes.',
      searchedKnowledges: [],
      tokens: 12,
      toolCalls: [],
    }),
  ),
}));

const request = useRouter(llmRouter);

describe('llmRouter', () => {
  it.each([
    ['POST', '/populate_knowledges'],
    ['GET', '/response?question=hi'],
  ])('should answer 401 to %s %s when the admin is not logged in', async (method, path) => {
    const response = await request(path, { method });

    expect(response.status).toBe(401);
  });
});

describe('POST /llm/populate_knowledges', () => {
  it('should update the knowledge base as the body asks', async () => {
    await request('/populate_knowledges', {
      body: JSON.stringify({ deleteMissing: true, knowledges: [{ key: 'hobbies', text: 'Robin hikes.' }] }),
      headers: { authorization: ADMIN_AUTHORIZATION, 'content-type': 'application/json' },
      method: 'POST',
    });

    expect(populateKnowledgeBase).toHaveBeenCalledExactlyOnceWith([{ key: 'hobbies', text: 'Robin hikes.' }], {
      deleteMissing: true,
      forceEmbedding: false,
      updateIfTextChanged: false,
    });
  });

  it('should answer what the update did', async () => {
    const response = await request('/populate_knowledges', {
      body: JSON.stringify({ knowledges: [{ key: 'hobbies', text: 'Robin hikes.' }] }),
      headers: { authorization: ADMIN_AUTHORIZATION, 'content-type': 'application/json' },
      method: 'POST',
    });

    expect(await response.json()).toStrictEqual({
      message: 'success',
      result: {
        created: 1,
        deleted: 0,
        deletedOrphanVectors: 0,
        deleteSkipped: false,
        errors: 0,
        totalTokens: 5,
        updated: 0,
      },
    });
  });

  it('should answer 400 and leave the base alone when there is no body', async () => {
    const response = await request('/populate_knowledges', {
      headers: { authorization: ADMIN_AUTHORIZATION },
      method: 'POST',
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toStrictEqual({ error: 'Invalid knowledges', message: 'error' });
    expect(populateKnowledgeBase).not.toHaveBeenCalled();
  });
});

describe('GET /llm/response', () => {
  it('should answer with all that the answer rests on', async () => {
    const response = await request('/response?question=Hobbies%3F&model=anthropic:claude-test', {
      headers: { authorization: ADMIN_AUTHORIZATION },
    });

    expect(await response.json()).toStrictEqual({
      knowledges: [{ distance: 0.25, knowledgeId: '1', knowledgeText: 'Robin hikes.' }],
      message: 'success',
      model: 'anthropic:claude-test',
      previousKnowledges: [],
      prompt: 'The prompt.',
      response: 'He hikes.',
      searchedKnowledges: [],
      tokens: 12,
      toolCalls: [],
    });
  });

  it('should take the parameters of the query', async () => {
    const query = new URLSearchParams({
      history: '[{"assistant":"Hiking.","user":"His hobbies?"}]',
      knowledgeCount: '3',
      knowledgeMaxDistance: '0.4',
      model: 'anthropic:claude-test',
      prompt: 'A prompt.',
      question: 'Why?',
    });

    await request(`/response?${query.toString()}`, { headers: { authorization: ADMIN_AUTHORIZATION } });

    expect(answerTestQuestion).toHaveBeenCalledExactlyOnceWith('Why?', {
      history: [{ assistant: 'Hiking.', user: 'His hobbies?' }],
      knowledgeLimits: { maxDistance: 0.4, resultCount: 3 },
      model: 'anthropic:claude-test',
      promptTemplate: 'A prompt.',
    });
  });

  it('should take the settings for the parameters left out', async () => {
    vi.mocked(getSettings).mockResolvedValue({
      ...SETTINGS,
      LLM_PROMPT: 'The prompt of the settings.',
      LLM_SLIM_MODEL: 'openai:slim-test',
    });

    await request('/response?question=Hobbies%3F', { headers: { authorization: ADMIN_AUTHORIZATION } });

    expect(answerTestQuestion).toHaveBeenCalledExactlyOnceWith('Hobbies?', {
      history: [],
      knowledgeLimits: { maxDistance: undefined, resultCount: undefined },
      model: 'openai:slim-test',
      promptTemplate: 'The prompt of the settings.',
    });
  });

  it('should answer 400 without asking the LLM when a parameter is invalid', async () => {
    const response = await request('/response?question=Hobbies%3F&knowledgeCount=0', {
      headers: { authorization: ADMIN_AUTHORIZATION },
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toStrictEqual({
      error: 'Invalid knowledgeCount, a positive integer',
      message: 'error',
    });
    expect(answerTestQuestion).not.toHaveBeenCalled();
  });
});
