/**
 * The entries of the knowledge base that the LLM reads in its prompt: those close to the question, and those of the
 * previous answers, because "and before that?" is close to nothing.
 */
import { beforeEach, describe, expect, it } from 'vitest';

import type { Visitor } from './helpers/visitor.ts';

import { populateKnowledgeBase } from '../../src/controllers/llmController/knowledge.ts';
import { KnowledgeModel } from '../../src/models/knowledge.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import { useChatServer } from './helpers/chatServer.ts';
import { useTestDatabase } from './helpers/database.ts';
import { ANY_ANSWER, lastLlmRequest, scriptLlm, streamChat } from './helpers/fakeChatProvider.ts';
import { EXACT_TEXT_ONLY, HOBBIES, OFF_TOPIC, SKILLS } from './helpers/knowledgeBase.ts';
import { approveCache, createCache } from './helpers/semanticCache.ts';
import { changeSetting } from './helpers/settings.ts';
import { ask, connectVisitor } from './helpers/visitor.ts';

useTestDatabase();
useChatServer();

/** Another entry of the fixtures. Only one test asks about it, so the semantic cache holds the answer of that test. */
const LOCATION = 'Robin Example lives in a fictional town and works remotely.';

/** Asks these questions, and gives the prompt that the LLM read for the last one. */
async function promptAfter(visitor: Visitor, ...questions: string[]): Promise<string> {
  for (const question of questions) {
    scriptLlm(ANY_ANSWER);
    await ask(visitor, question);
  }
  return lastLlmRequest().system;
}

function countOf(part: string, text: string): number {
  return text.split(part).length - 1;
}

beforeEach(async () => {
  await changeSetting('LLM_KNOWLEDGE_MAX_DISTANCE', EXACT_TEXT_ONLY);
});

describe('the entries close to the question', () => {
  it('should be the only ones in the prompt', async () => {
    const prompt = await promptAfter(await connectVisitor(), SKILLS);

    expect(prompt).toContain(SKILLS);
    expect(countOf('Robin Example', prompt)).toBe(1); // every entry starts with it
  });

  it('should leave no trace in the prompt when there is none', async () => {
    const prompt = await promptAfter(await connectVisitor(), OFF_TOPIC);

    expect(prompt).not.toContain('Robin Example');
    expect(prompt).not.toContain('undefined');
  });
});

describe('the entries of the previous answers', () => {
  beforeEach(async () => {
    // one of the tests deletes an entry
    await populateKnowledgeBase([
      { key: 'skills', text: SKILLS },
      { key: 'hobbies', text: HOBBIES },
    ]);
  });

  it('should be in the prompt when the question is close to none', async () => {
    const prompt = await promptAfter(await connectVisitor(), SKILLS, OFF_TOPIC);

    expect(prompt).toContain(SKILLS);
  });

  it('should be stored with the message whose question they are close to, not with the next one', async () => {
    const visitor = await connectVisitor();

    await promptAfter(visitor, SKILLS, OFF_TOPIC);

    const skills = await KnowledgeModel.findOne({ key: 'skills' });
    const messages = await MessageModel.find({ conversation: visitor.conversationId }).sort({ createdAt: 'asc' });
    expect(messages.map(({ knowledges }) => knowledges.map(String))).toStrictEqual([[String(skills?._id)], []]);
  });

  it('should come after those of the question, and only once', async () => {
    const prompt = await promptAfter(await connectVisitor(), SKILLS, HOBBIES, SKILLS);

    expect(countOf(SKILLS, prompt)).toBe(1);
    expect(prompt.indexOf(SKILLS)).toBeLessThan(prompt.indexOf(HOBBIES));
    expect(prompt).toContain(HOBBIES);
  });

  it('should come from the last LLM_KNOWLEDGE_PREVIOUS_ANSWERS_MAX answers', async () => {
    await changeSetting('LLM_KNOWLEDGE_PREVIOUS_ANSWERS_MAX', 1);

    const prompt = await promptAfter(await connectVisitor(), SKILLS, HOBBIES, OFF_TOPIC);

    expect(prompt).toContain(HOBBIES);
    expect(prompt).not.toContain(SKILLS);
  });

  it('should not be in the prompt when LLM_KNOWLEDGE_PREVIOUS_ANSWERS_MAX is 0', async () => {
    await changeSetting('LLM_KNOWLEDGE_PREVIOUS_ANSWERS_MAX', 0);

    const prompt = await promptAfter(await connectVisitor(), SKILLS, OFF_TOPIC);

    expect(prompt).not.toContain(SKILLS);
  });

  it('should be the LLM_KNOWLEDGE_COUNT_PER_PREVIOUS_ANSWER closest ones of each answer', async () => {
    const visitor = await connectVisitor();
    await changeSetting('LLM_KNOWLEDGE_COUNT_PER_PREVIOUS_ANSWER', 1);
    await changeSetting('LLM_KNOWLEDGE_MAX_DISTANCE', 0); // no limit: the question finds all the entries
    await promptAfter(visitor, SKILLS);
    await changeSetting('LLM_KNOWLEDGE_MAX_DISTANCE', EXACT_TEXT_ONLY);

    const prompt = await promptAfter(visitor, OFF_TOPIC);

    expect(prompt).toContain(SKILLS);
    expect(countOf('Robin Example', prompt)).toBe(1);
  });

  it('should be in the prompt when the answer came from the semantic cache', async () => {
    const visitor = await connectVisitor();
    await createCache(LOCATION, 'In a town.');
    await approveCache(LOCATION);
    await ask(visitor, LOCATION);
    expect(streamChat).not.toHaveBeenCalled();

    const prompt = await promptAfter(visitor, OFF_TOPIC);

    expect(prompt).toContain(LOCATION);
  });

  it('should leave no trace in the prompt when they have been deleted since', async () => {
    const visitor = await connectVisitor();
    await promptAfter(visitor, SKILLS);
    await KnowledgeModel.findOneAndDelete({ key: 'skills' });

    const prompt = await promptAfter(visitor, OFF_TOPIC);

    expect(prompt).not.toContain(SKILLS);
    expect(prompt).not.toContain('undefined');
  });
});
