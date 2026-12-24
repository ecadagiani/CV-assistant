/** A visitor whose connection is cut while the LLM writes: the client reads the end of the answer in /api/start. */
import { expect, it } from 'vitest';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { RESPONSE_TYPE } from '../../src/constants.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import {
  connectVisitor,
  disconnect,
  EVENT_TIMEOUT_MS,
  nextEvent,
  scriptFallbackIntent,
  useChatServer,
} from './helpers/chatClient.ts';
import { useTestDatabase } from './helpers/database.ts';
import { streamChat } from './helpers/fakeChatProvider.ts';

useTestDatabase();
useChatServer();

it('writes the answer to its end, and saves it whole', async () => {
  const visitor = await connectVisitor();
  let resumeStream: () => void = () => undefined;
  const departure = new Promise<void>((resolve) => {
    resumeStream = resolve;
  });
  scriptFallbackIntent();
  streamChat.mockImplementation(async function* streamAroundDeparture() {
    yield { text: 'Robin ', type: 'text' };
    yield { text: 'sails ', type: 'text' };
    await departure;
    for (const text of ['on ', 'Sundays.']) yield { text, type: 'text' };
  });
  const firstText = nextEvent(visitor.socket, 'send_stream');
  visitor.socket.emit('send_userMessage', { content: { text: 'Does Robin sail?' }, type: 'DEFAULT' });
  await firstText;

  await disconnect(visitor);
  resumeStream();

  await expect
    .poll(() => MessageModel.findOne({ conversation: visitor.conversationId }).lean(), { timeout: EVENT_TIMEOUT_MS })
    .toMatchObject({
      responseId: RESPONSE_ID.R_LLM,
      responses: [{ content: { text: 'Robin sails on Sundays.' }, type: RESPONSE_TYPE.LLM_RESPONSE }],
    });
});
