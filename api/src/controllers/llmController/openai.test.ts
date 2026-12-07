/** The chat completions of openai.js, with the OpenAI client mocked; the tokens are counted for real. */
/* eslint-disable @typescript-eslint/naming-convention -- the OpenAI API fields are snake_case */
import { afterEach, describe, expect, it, vi } from 'vitest';

import * as openai from './openai.js';

const { getLlmResponse, openAiClient, streamLlmResponse } = openai;
// the JSDoc of these async functions does not say they return a promise
const createPrompt = openai.createPrompt as unknown as (
  ...args: Parameters<typeof openai.createPrompt>
) => Promise<string>;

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
    expect(results).toStrictEqual([
      { content: 'Robin ', isDone: false, isStreamDone: false, response: 'Robin ' },
      { content: 'works.', isDone: false, isStreamDone: true, response: 'Robin works.' },
      {
        isDone: true,
        isStreamDone: true,
        response: 'Robin works.',
        totalTokens: 18, // o200k: 2 for the system prompt, 2 for the question, 3 for the answer, plus 11
      },
    ]);
  });
});
