/** createPrompt: the system prompt built from the LLM_PROMPT setting. */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createPrompt } from './prompt.ts';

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

  it('leaves the context empty when no knowledge is close enough to the question', async () => {
    const prompt = await createPrompt([], 'Hello');

    expect(prompt).toMatch(/\nContext:\n\nQuestion: Hello$/);
    expect(prompt).not.toContain('undefined');
  });

  it('replaces only the first occurrence of a placeholder', async () => {
    expect(await createPrompt([], 'Why?', '{{userQuestion}} and {{userQuestion}}')).toBe('Why? and {{userQuestion}}');
  });
});
