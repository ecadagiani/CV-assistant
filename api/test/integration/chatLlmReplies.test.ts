/** The replies that the LLM proposes under its answer, over a real socket: suggest_replies, then a click. */
import { describe, expect, it } from 'vitest';

import { PAYLOADS } from '#resources/constants/payloads.ts';

import { askLlmTurns } from '../helpers/askLlm.ts';
import { ask, connectVisitor, scriptIntent, useChatServer } from '../helpers/chatClient.ts';
import { useTestDatabase } from '../helpers/database.ts';
import { streamChat } from '../helpers/fakeChatProvider.ts';

useTestDatabase();
useChatServer();

const STUDIES = 'What did Robin study?';

/** Asks a question whose answer proposes these replies. */
async function askWithReplies(question: string, replies: unknown[]) {
  const visitor = await connectVisitor();
  const calls = [{ input: { replies }, name: 'suggest_replies' }];
  const result = await askLlmTurns(visitor, question, [{ calls, texts: ['An answer.'] }]);
  return { ...result, visitor };
}

describe('replies proposed by the LLM', () => {
  it('sends them after the contact button, and saves them', async () => {
    const { answer, saved } = await askWithReplies('Does Robin paint?', [{ text: STUDIES }, { button: 'PDF_CV' }]);

    expect(answer.buttons).toMatchObject([
      { payload: PAYLOADS.CONTACT_SIMPLE },
      { text: { en: STUDIES, fr: STUDIES } },
      { payload: PAYLOADS.PDF_CV },
    ]);
    expect(answer.buttons?.[1]).not.toHaveProperty('payload');
    expect(saved.buttons.map(({ payload }) => payload)).toStrictEqual([
      PAYLOADS.CONTACT_SIMPLE,
      undefined,
      PAYLOADS.PDF_CV,
    ]);
  });

  it('has the LLM write the text when it searched, then only proposed its replies', async () => {
    const buttons = [{ payload: PAYLOADS.CONTACT_SIMPLE }, { text: { en: STUDIES } }, { payload: PAYLOADS.PDF_CV }];
    const replies = [{ text: STUDIES }, { button: 'PDF_CV' }];

    const { answer, saved } = await askLlmTurns(await connectVisitor(), 'Does Robin juggle?', [
      { calls: [{ input: { query: 'juggling' }, name: 'search_knowledge' }] },
      { calls: [{ input: { replies }, name: 'suggest_replies' }] },
      { texts: ['He ', 'does not.'] },
    ]);

    expect(streamChat).toHaveBeenCalledTimes(3);
    expect(answer).toMatchObject({ buttons, responses: [{ content: { text: 'He does not.' } }] });
    expect(saved.toObject()).toMatchObject({ buttons, responses: [{ content: { text: 'He does not.' } }] });
  });

  it('never sends a payload that the LLM invents, and still sends three buttons', async () => {
    const { answer, saved } = await askWithReplies('Does Robin sing?', [
      { button: 'free_money' },
      { payload: 'free_money', text: 'Free money' },
    ]);

    expect(answer.buttons).toHaveLength(3);
    expect(answer.buttons?.slice(0, 2)).toMatchObject([
      { payload: PAYLOADS.CONTACT_SIMPLE },
      { payload: PAYLOADS.ALL_POSSIBILITIES },
    ]);
    expect(Object.values(PAYLOADS)).toContain(answer.buttons?.[2]?.payload);
    expect(JSON.stringify(saved)).not.toMatch(/free.money/i);
  });

  it('answers a click on a question of the LLM as a message typed by the visitor', async () => {
    const { visitor } = await askWithReplies('Does Robin dance?', [{ text: STUDIES }]);
    scriptIntent('question.hobbies');

    // what the client sends for a button without payload
    const answer = await ask(visitor, { text: STUDIES });

    expect(answer.responses).toMatchObject([{ content: 'Robin enjoys fictional hiking.' }]);
  });
});
