/** The text that the LLM writes: it reaches the page and MongoDB as it is, and whole. */
import { describe, expect, it } from 'vitest';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../../src/constants.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import { SemanticCacheModel } from '../../src/models/semanticCache.ts';
import { contentOf, EVENT_TIMEOUT_MS, nextEvent } from './helpers/chatEvents.ts';
import { disconnect, useChatServer } from './helpers/chatServer.ts';
import { useTestDatabase } from './helpers/database.ts';
import { scriptLlm, scriptPausedLlm } from './helpers/fakeChatProvider.ts';
import { ask, connectVisitor } from './helpers/visitor.ts';

useTestDatabase();
useChatServer();

describe('an answer of the LLM', () => {
  it('should be sent and stored as written when it holds code, a quote and a link', async () => {
    const visitor = await connectVisitor();
    const question = 'How does Robin type a promise?';
    const texts = ['> With `Promise<', 'User>`, if a<b && b>c.\n\nSee <https://example.test/?a=1&b=2>.'];
    const text = texts.join('');
    scriptLlm({ texts });

    const { answer, saved } = await ask(visitor, question);

    expect(contentOf(answer.responses[0])).toStrictEqual({ isVerified: false, text });
    expect(saved.responses[0]?.content).toStrictEqual({ isVerified: false, text });
    const cache = await SemanticCacheModel.findOne({ question }).lean();
    expect(cache?.responses[0]?.response).toBe(text);
  });

  it('should be stored whole when the visitor leaves before its end', async () => {
    const { conversationId, socket } = await connectVisitor();
    const resumeWriting = scriptPausedLlm(['Robin ', 'sails '], ['on ', 'Sundays.']);

    const firstText = nextEvent(socket, 'send_stream');
    socket.emit('send_userMessage', { content: { text: 'Does Robin sail?' }, type: USER_MESSAGE_TYPE.DEFAULT });
    await firstText;
    await disconnect(socket);
    resumeWriting();

    // the visitor who comes back reads it in the conversation that POST /api/start gives
    await expect
      .poll(() => MessageModel.findOne({ conversation: conversationId }).lean(), { timeout: EVENT_TIMEOUT_MS })
      .toMatchObject({
        responseId: RESPONSE_ID.R_LLM,
        responses: [{ content: { text: 'Robin sails on Sundays.' }, type: RESPONSE_TYPE.LLM_RESPONSE }],
      });
  });
});
