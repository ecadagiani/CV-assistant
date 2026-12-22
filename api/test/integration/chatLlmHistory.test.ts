/** The previous exchanges of the conversation that the LLM receives with a question, over a real socket. */
import { describe, expect, it } from 'vitest';

import { makePayloadCompanyExperience, PAYLOADS } from '#resources/constants/payloads.ts';
import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { askLlm, askLlmTurns } from '../helpers/askLlm.ts';
import { ask, connectVisitor, useChatServer } from '../helpers/chatClient.ts';
import { useTestDatabase } from '../helpers/database.ts';
import { lastLlmRequest, streamChat } from '../helpers/fakeChatProvider.ts';
import { withSetting } from '../helpers/liveSettings.ts';

useTestDatabase();
useChatServer();

describe('history of the LLM', () => {
  it('holds in full the long prepared answer that the visitor just read', async () => {
    // every text of the fixtures is too long for a summarized answer
    await withSetting('LLM_PREVIOUS_MESSAGE_SUMMARIZED_MAX_LENGTH', 10, async () => {
      const visitor = await connectVisitor();
      await ask(visitor, { payload: PAYLOADS.SUMMARY, text: 'Summary' });

      await askLlm(visitor, 'Which software exactly?');

      expect(lastLlmRequest().messages).toStrictEqual([
        { content: 'Summary', role: 'user' },
        { content: 'Robin Example builds fictional software.', role: 'assistant' },
        { content: 'Which software exactly?', role: 'user' },
      ]);
    });
  });

  it('holds the text of the company card that the visitor just read', async () => {
    const visitor = await connectVisitor();
    await ask(visitor, { payload: makePayloadCompanyExperience('acme_robotics'), text: 'Acme Robotics' });

    await askLlm(visitor, 'What did the dashboards show?');

    expect(lastLlmRequest().messages[1]?.content).toContain('Robin built fictional robot dashboards.');
  });

  it('leaves out an answer that failed after its first words', async () => {
    const visitor = await connectVisitor();
    streamChat.mockImplementationOnce(async function* failingStream() {
      yield { text: 'Robin was ', type: 'text' };
      await Promise.resolve();
      throw new Error('connection reset');
    });
    const { saved } = await askLlmTurns(visitor, 'What was Robin?');
    expect(saved.responseId).toBe(RESPONSE_ID.R_ERROR);

    await askLlm(visitor, 'Who is Robin today?');

    expect(lastLlmRequest().messages).toStrictEqual([{ content: 'Who is Robin today?', role: 'user' }]);
  });
});
