import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getSetting } from '../settingController/index.ts';
import { createPrompt } from './prompt.ts';

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 4, 2, 10, 30), toFake: ['Date'] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('createPrompt', () => {
  it('should fill the LLM_PROMPT setting when no template is given', async () => {
    vi.mocked(getSetting).mockResolvedValue('{{datetime}} | {{knowledges}} | {{userQuestion}}');

    const prompt = await createPrompt(
      [
        { knowledgeId: '1', knowledgeText: 'Robin climbs.' },
        { knowledgeId: '2', knowledgeText: 'Robin hikes.' },
      ],
      'Why?',
    );

    expect(prompt).toMatch(/^Sat May 02 2026 10:30:00 GMT.* \| Robin climbs\.\nRobin hikes\. \| Why\?$/);
  });

  it('should fill the given template instead of the setting', async () => {
    const prompt = await createPrompt(
      [{ knowledgeId: '1', knowledgeText: 'Robin climbs.' }],
      'Why?',
      'Q={{userQuestion}} K={{knowledges}}',
    );

    expect(prompt).toBe('Q=Why? K=Robin climbs.');
  });

  it('should leave the context empty when no entry is close enough to the question', async () => {
    const prompt = await createPrompt([], 'Hello', 'Context: [{{knowledges}}] {{userQuestion}}');

    expect(prompt).toBe('Context: [] Hello');
  });

  // the special patterns of String.replace
  it.each(['$&', "$'", '$$'])('should keep %s as it is when the visitor types it', async (question) => {
    const prompt = await createPrompt([], question, '{{userQuestion}}');

    expect(prompt).toBe(question);
  });

  it.each(['$&', "$'", '$$'])('should keep %s as it is when the knowledge base holds it', async (knowledgeText) => {
    const prompt = await createPrompt([{ knowledgeId: '1', knowledgeText }], 'Why?', '{{knowledges}}');

    expect(prompt).toBe(knowledgeText);
  });

  it('should fill only the first of two identical placeholders', async () => {
    const prompt = await createPrompt([], 'Why?', '{{userQuestion}} and {{userQuestion}}');

    expect(prompt).toBe('Why? and {{userQuestion}}');
  });
});
