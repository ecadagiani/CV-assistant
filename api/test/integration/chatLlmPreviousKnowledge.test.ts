/**
 * The knowledges that the previous LLM answers of a conversation hand over to the prompt of the next one, over a real
 * socket. LLM_KNOWLEDGE_MAX_DISTANCE is set so that a question retrieves only the knowledge whose text it repeats, and
 * a question of z letters none (see test/helpers/fakeVectorStore.ts).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Visitor } from '../helpers/chatClient.ts';

import { streamLlmResponse } from '../../src/controllers/llmController/index.ts';
import { populateKnowledgeBase } from '../../src/controllers/llmController/knowledge/index.ts';
import Knowledge from '../../src/models/knowledge/index.ts';
import Message from '../../src/models/message/index.ts';
import {
  ask,
  collectStream,
  connectVisitor,
  EVENT_TIMEOUT_MS,
  scriptFallbackIntent,
  scriptLlmStream,
  useChatServer,
} from '../helpers/chatClient.ts';
import { useTestDatabase } from '../helpers/database.ts';
import { withSetting } from '../helpers/liveSettings.ts';
import { newCache } from '../helpers/semanticCache.ts';

useTestDatabase();
useChatServer();

const SKILLS = 'Robin Example masters JavaScript and knows Python.';
const HOBBIES = 'Robin Example enjoys fictional hiking and board games.';
// no other test asks it, so that its only semantic cache is the one of the test
const LOCATION = 'Robin Example lives in a fictional town and works remotely.';
const FOLLOW_UP = 'zzz zzz';

/** Asks a question that the LLM answers, and returns the prompt sent to it once the answer is saved. */
async function promptFor(visitor: Visitor, question: string): Promise<string> {
  scriptFallbackIntent();
  scriptLlmStream(['An answer.'], 10);
  await Promise.all([collectStream(visitor.socket), ask(visitor, { text: question })]);
  await vi.waitFor(
    async () => {
      const [message] = await Message.find({ conversation: visitor.conversationId }).sort({ createdAt: 'desc' });
      expect(message?.tokens?.completion).toBe(10);
    },
    { timeout: EVENT_TIMEOUT_MS },
  );
  const [prompt] = vi.mocked(streamLlmResponse).mock.lastCall ?? [];
  return String(prompt);
}

/** Asks the questions in one new conversation, and returns the prompt of the last one. */
function lastPromptOf(...questions: string[]): Promise<string> {
  return withSetting('LLM_KNOWLEDGE_MAX_DISTANCE', 0.001, async () => {
    const visitor = await connectVisitor();
    let prompt = '';
    for (const question of questions) prompt = await promptFor(visitor, question);
    return prompt;
  });
}

function occurrences(text: string, part: string): number {
  return text.split(part).length - 1;
}

describe('knowledges of the previous answers in the LLM prompt', () => {
  // a test deletes one of them
  beforeEach(async () => {
    await populateKnowledgeBase([
      { key: 'skills', text: SKILLS },
      { key: 'hobbies', text: HOBBIES },
    ]);
  });

  it('keeps the knowledge of the first answer for a question that retrieves none', async () => {
    expect(await lastPromptOf(SKILLS, FOLLOW_UP)).toContain(SKILLS);
  });

  it('records on each message the knowledges of its own question only', async () => {
    await withSetting('LLM_KNOWLEDGE_MAX_DISTANCE', 0.001, async () => {
      const visitor = await connectVisitor();
      await promptFor(visitor, SKILLS);
      await promptFor(visitor, FOLLOW_UP);

      const skills = await Knowledge.findOne({ key: 'skills' });
      const messages = await Message.find({ conversation: visitor.conversationId }).sort({ createdAt: 'asc' });
      expect(messages.map(({ knowledges }) => knowledges.map(String))).toStrictEqual([[String(skills?._id)], []]);
    });
  });

  it('puts a knowledge found again once, and that of the question before those of the previous answers', async () => {
    const prompt = await lastPromptOf(SKILLS, HOBBIES, SKILLS);

    expect(occurrences(prompt, SKILLS)).toBe(1);
    expect(prompt.indexOf(SKILLS)).toBeLessThan(prompt.indexOf(HOBBIES));
    expect(prompt).toContain(HOBBIES);
  });

  it('reads the last LLM_KNOWLEDGE_PREVIOUS_ANSWERS_MAX answers', async () => {
    const prompt = await withSetting('LLM_KNOWLEDGE_PREVIOUS_ANSWERS_MAX', 1, () =>
      lastPromptOf(SKILLS, HOBBIES, FOLLOW_UP),
    );

    expect(prompt).toContain(HOBBIES);
    expect(prompt).not.toContain(SKILLS);
  });

  it('takes the LLM_KNOWLEDGE_COUNT_PER_PREVIOUS_ANSWER closest knowledges of an answer', async () => {
    // every knowledge is within this distance of the first question, the closest being the one it repeats
    const prompt = await withSetting('LLM_KNOWLEDGE_COUNT_PER_PREVIOUS_ANSWER', 1, async () => {
      const visitor = await connectVisitor();
      await withSetting('LLM_KNOWLEDGE_MAX_DISTANCE', 0, () => promptFor(visitor, SKILLS));
      return withSetting('LLM_KNOWLEDGE_MAX_DISTANCE', 0.001, () => promptFor(visitor, FOLLOW_UP));
    });

    expect(prompt).toContain(SKILLS);
    expect(occurrences(prompt, 'Robin Example')).toBe(1);
  });

  it('hands over the knowledges of an answer given from the semantic cache', async () => {
    const cache = await newCache(LOCATION, 'In a town.');
    cache.shouldUseCache = true;
    await cache.save();

    await withSetting('LLM_KNOWLEDGE_MAX_DISTANCE', 0.001, async () => {
      const visitor = await connectVisitor();
      scriptFallbackIntent();
      await ask(visitor, { text: LOCATION });
      expect(vi.mocked(streamLlmResponse)).not.toHaveBeenCalled();

      expect(await promptFor(visitor, FOLLOW_UP)).toContain(LOCATION);
    });
  });

  it('leaves out a knowledge deleted since', async () => {
    await withSetting('LLM_KNOWLEDGE_MAX_DISTANCE', 0.001, async () => {
      const visitor = await connectVisitor();
      await promptFor(visitor, SKILLS);
      await Knowledge.findOneAndDelete({ key: 'skills' });

      const prompt = await promptFor(visitor, FOLLOW_UP);
      expect(prompt).not.toContain(SKILLS);
      expect(prompt).not.toContain('undefined');
    });
  });

  it('adds no knowledge of the previous answers when LLM_KNOWLEDGE_PREVIOUS_ANSWERS_MAX is 0', async () => {
    const prompt = await withSetting('LLM_KNOWLEDGE_PREVIOUS_ANSWERS_MAX', 0, () => lastPromptOf(SKILLS, FOLLOW_UP));

    expect(prompt).not.toContain(SKILLS);
  });
});
