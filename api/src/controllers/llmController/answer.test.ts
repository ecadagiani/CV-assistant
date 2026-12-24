import { describe, expect, it, vi } from 'vitest';

import { fakeMessage } from '../../../test/helpers/chatFakes.ts';
import { startAnswer } from './answer.ts';
import { streamCompletion } from './completion.ts';

vi.mock(import('./completion.ts'), () => ({ streamCompletion: vi.fn() }));
vi.mock(import('./previousKnowledges.ts'), () => ({
  getPreviousKnowledges: vi.fn(() => Promise.resolve([{ knowledgeId: 'previous', knowledgeText: 'Robin hikes.' }])),
}));

describe('startAnswer', () => {
  it('should put in the prompt the entries of the question, then those of the previous answers', async () => {
    const { prompt } = await startAnswer({
      knowledges: [{ knowledgeId: 'closest', knowledgeText: 'Robin climbs.' }],
      model: 'openai:large',
      previousMessages: [],
      promptTemplate: '{{knowledges}} {{userQuestion}}',
      question: 'Why?',
      userId: 'visitor',
    });

    expect(prompt).toBe('Robin climbs.\nRobin hikes. Why?');
  });

  it('should send the previous exchanges in the language of the page', async () => {
    const greeting = fakeMessage({
      responseId: 'R_FIRST_WELCOME',
      responses: [{ content: { en: 'Hello.', fr: 'Bonjour.' }, type: 'TEXT_RESPONSE' }],
      userMessage: { content: {}, type: 'INITIATE' },
    });

    await startAnswer({
      knowledges: [],
      language: 'fr',
      model: 'openai:large',
      previousMessages: [greeting],
      question: 'Pourquoi ?',
      userId: 'visitor',
    });

    expect(vi.mocked(streamCompletion).mock.lastCall?.[0].history).toStrictEqual([
      { assistant: 'Bonjour.', user: '--open_conversation--' },
    ]);
  });

  it('should let its caller stop the LLM', async () => {
    const { signal } = new AbortController();

    await startAnswer({
      knowledges: [],
      model: 'openai:large',
      previousMessages: [],
      question: 'Why?',
      signal,
      userId: 'visitor',
    });

    expect(vi.mocked(streamCompletion).mock.lastCall?.[0].signal).toBe(signal);
  });

  it('should tell the tools which entries the prompt already holds', async () => {
    await startAnswer({
      knowledges: [{ knowledgeId: 'closest', knowledgeText: 'Robin climbs.' }],
      model: 'openai:large',
      previousMessages: [],
      question: 'Why?',
      userId: 'visitor',
    });

    expect(vi.mocked(streamCompletion).mock.lastCall?.[0].toolContext.knowledgeIdsInPrompt).toStrictEqual([
      'closest',
      'previous',
    ]);
  });
});
