/** What the chat says when a page opens. The greeting of a new visitor is in chat.test.ts. */
import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { MessageModel } from '../../src/models/message/index.ts';
import { answersDuring, contentOf } from './helpers/chatEvents.ts';
import { connectSocket, useChatServer } from './helpers/chatServer.ts';
import { useTestDatabase } from './helpers/database.ts';
import { changeSetting } from './helpers/settings.ts';
import { connectVisitor, openPage } from './helpers/visitor.ts';

useTestDatabase();
useChatServer();

const HOUR_MS = 3_600_000;

describe('opening the page', () => {
  it('should send nothing and store nothing when the page is in incognito mode', async () => {
    const { conversationId, socket } = await connectVisitor();

    const answers = answersDuring(socket, 300);
    socket.emit('send_init', { conversationId, incognitoMode: true });

    expect(await answers).toStrictEqual([]);
    expect(await MessageModel.countDocuments({ conversation: conversationId })).toBe(0);
  });

  it('should show the same buttons, without greeting again, when the visitor reloads the page', async () => {
    const visitor = await connectVisitor();
    const { answer: greeting } = await openPage(visitor);

    const { answer, saved } = await openPage(visitor);

    expect(answer.responses).toStrictEqual([]);
    expect(answer.buttons).toStrictEqual(greeting.buttons);
    expect(saved.responseId).toBe(RESPONSE_ID.R_EMPTY);
  });

  it('should welcome the visitor back when their last message is more than 12 hours old', async () => {
    await changeSetting('NO_SEE_DURATION', 12 * HOUR_MS);
    const visitor = await connectVisitor();
    await openPage(visitor);
    // the raw collection: Mongoose never changes the createdAt of a document
    await MessageModel.collection.updateMany(
      { conversation: new Types.ObjectId(visitor.conversationId) },
      { $set: { createdAt: new Date(Date.now() - 13 * HOUR_MS) } },
    );

    visitor.socket.disconnect();
    const socket = await connectSocket(visitor);
    const { answer } = await openPage({ ...visitor, socket });

    expect(answer.responses.map(contentOf)).toContain('Welcome back!');
  });
});
