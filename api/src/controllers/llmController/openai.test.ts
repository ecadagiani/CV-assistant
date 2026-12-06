/** The OpenAI calls (openai.js, embedding.js, token.js), with the OpenAI client mocked. */
/* eslint-disable @typescript-eslint/naming-convention -- the OpenAI API fields are snake_case */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TEST_SETTINGS } from '../../../test/helpers/fakeSettings.ts';
import { getEmbedding } from './embedding.js';
import * as openai from './openai.js';
import * as token from './token.js';

vi.mock(import('../settingController.js'), () => import('../../../test/helpers/fakeSettings.ts'));

const { getLlmResponse, openAiClient, streamLlmResponse } = openai;
// the JSDoc of these async functions does not say they return a promise
const createPrompt = openai.createPrompt as unknown as (
  ...args: Parameters<typeof openai.createPrompt>
) => Promise<string>;
const getTokensLength = token.getTokensLength as (text: string, model: string) => Promise<number>;

interface StreamChunk {
  choices: { delta: { content?: string }; finish_reason: null | string }[];
}

function mockCreate(value: unknown) {
  return vi.spyOn(openAiClient.chat.completions, 'create').mockResolvedValue(value as never);
}

async function* chunks(...contents: string[]): AsyncGenerator<StreamChunk> {
  for (const [index, content] of contents.entries()) {
    await Promise.resolve();
    yield { choices: [{ delta: { content }, finish_reason: index === contents.length - 1 ? 'stop' : null }] };
  }
}

afterEach(() => {
  vi.useRealTimers();
});

describe('createPrompt', () => {
  it('replaces the knowledges, the question and the date in the LLM_PROMPT setting', async () => {
    vi.useFakeTimers({ now: new Date(2026, 4, 2, 10, 30), toFake: ['Date'] });

    const prompt = await createPrompt([{ knowledgeText: 'First fact.' }, { knowledgeText: 'Second fact.' }], 'Why?');

    expect(prompt).toBe(
      `Date: Sat May 02 2026 ${new Date().toTimeString()}\nContext:\nFirst fact.\nSecond fact.\nQuestion: Why?`,
    );
  });

  it('uses the given template, and keeps a template without placeholders as it is', async () => {
    expect(await createPrompt([{ knowledgeText: 'Fact.' }], 'Why?', 'Q={{userQuestion}} K={{knowledges}}')).toBe(
      'Q=Why? K=Fact.',
    );
    expect(await createPrompt([], 'Why?', 'No placeholder')).toBe('No placeholder');
  });

  it('replaces only the first occurrence of a placeholder', async () => {
    expect(await createPrompt([], 'Why?', '{{userQuestion}} and {{userQuestion}}')).toBe('Why? and {{userQuestion}}');
  });
});

describe('getLlmResponse', () => {
  it('sends the system prompt, the history as user and assistant turns, then the question', async () => {
    const create = mockCreate({ choices: [{ message: { content: 'Answer.' } }], usage: { total_tokens: 12 } });

    const result = await getLlmResponse('System.', 'Question?', 'user-id', [{ assistant: 'A1', user: 'Q1' }], {
      model: 'test-large-model',
      temperature: 0.2,
    });

    expect(result).toStrictEqual({ response: 'Answer.', totalTokens: 12 });
    expect(create).toHaveBeenCalledWith({
      frequency_penalty: 0,
      messages: [
        { content: 'System.', role: 'system' },
        { content: 'Q1', role: 'user' },
        { content: 'A1', role: 'assistant' },
        { content: 'Question?', role: 'user' },
      ],
      model: 'test-large-model',
      presence_penalty: 0,
      stream: false,
      temperature: 0.2,
      user: 'user-id',
    });
  });

  it('returns an empty object when the LLM gives no choice', async () => {
    mockCreate({ choices: [] });

    expect(await getLlmResponse('System.', 'Question?', 'user-id')).toStrictEqual({});
  });
});

describe('streamLlmResponse', () => {
  it('yields the whole text so far after each chunk, then the total of tokens', async () => {
    const create = mockCreate(chunks('Robin ', 'works.'));

    const results = [];
    for await (const result of streamLlmResponse('System.', 'Question?', 'user-id', [], { model: 'test-slim-model' })) {
      results.push(result);
    }

    expect(create).toHaveBeenCalledWith(expect.objectContaining({ model: 'test-slim-model', stream: true }));
    const promptTokens =
      (await getTokensLength('System.', 'test-slim-model')) + (await getTokensLength('Question?', 'test-slim-model'));
    expect(results).toStrictEqual([
      { content: 'Robin ', isDone: false, isStreamDone: false, response: 'Robin ' },
      { content: 'works.', isDone: false, isStreamDone: true, response: 'Robin works.' },
      {
        isDone: true,
        isStreamDone: true,
        response: 'Robin works.',
        totalTokens: promptTokens + 11 + (await getTokensLength('Robin works.', 'test-slim-model')),
      },
    ]);
  });
});

describe('getTokensLength', () => {
  it('counts the tokens with the tokenizer of the model', async () => {
    expect(await getTokensLength('Hello world', 'test-large-model')).toBe(2);
    expect(await getTokensLength('Hello world', 'test-embedding-model')).toBe(2);
  });

  it('throws on a model that is not one of the three model settings', async () => {
    // streamLlmResponse counts the tokens of its answer this way: a model outside the three
    // settings makes the stream fail after the whole answer was sent
    await expect(getTokensLength('Hello', 'another-model')).rejects.toThrow('Invalid model');
  });
});

describe('getEmbedding', () => {
  it('embeds the text with the OPENAI_EMBEDDING_MODEL setting', async () => {
    const create = vi
      .spyOn(openAiClient.embeddings, 'create')
      .mockResolvedValue({ data: [{ embedding: [0.1, 0.2] }], usage: { total_tokens: 3 } } as never);

    expect(await getEmbedding('Some text')).toStrictEqual({ embedding: [0.1, 0.2], totalTokens: 3 });
    expect(create).toHaveBeenCalledWith({
      encoding_format: 'float',
      input: 'Some text',
      model: TEST_SETTINGS.OPENAI_EMBEDDING_MODEL,
    });
  });

  it('returns an empty object when the API gives no embedding', async () => {
    vi.spyOn(openAiClient.embeddings, 'create').mockResolvedValue({ data: [] } as never);

    expect(await getEmbedding('Some text')).toStrictEqual({});
  });
});
