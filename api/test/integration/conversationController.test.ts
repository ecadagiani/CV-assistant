/** The conversation that a visitor goes on with. The route that opens it: startRoute.test.ts. */
import { describe, expect, it } from 'vitest';

import { findConversation, openConversation } from '../../src/controllers/conversationController.ts';
import { ConversationModel } from '../../src/models/conversation.ts';
import { UserModel } from '../../src/models/user.ts';
import { useTestDatabase } from './helpers/database.ts';

useTestDatabase();

const DETAILS = { ip: '10.70.0.1', language: 'en', location: undefined, origin: '', userAgent: 'vitest' } as const;

describe('findConversation', () => {
  it('should find the conversation and its user when the visitor holds the secret', async () => {
    const { conversation, user } = await openConversation(DETAILS);

    const found = await findConversation({ conversationId: String(conversation._id), userSecret: user.secret });

    expect([found.conversation?._id, found.user?._id]).toStrictEqual([conversation._id, user._id]);
  });

  it('should find the last conversation when the visitor asks for all of them', async () => {
    const { user } = await openConversation(DETAILS);
    const { conversation: last } = await openConversation({ ...DETAILS, user });

    const found = await findConversation({
      allConversations: true,
      conversationId: undefined,
      userSecret: user.secret,
    });

    expect(found.conversation?._id).toStrictEqual(last._id);
  });

  it('should find the user alone when the visitor gives no conversation id', async () => {
    const { user } = await openConversation(DETAILS);

    const found = await findConversation({ conversationId: undefined, userSecret: user.secret });

    expect([found.conversation, found.user?._id]).toStrictEqual([undefined, user._id]);
  });

  it('should find the user alone when the conversation is the one of somebody else', async () => {
    const { conversation } = await openConversation(DETAILS);
    const { user } = await openConversation(DETAILS);

    const found = await findConversation({ conversationId: String(conversation._id), userSecret: user.secret });

    expect([found.conversation, found.user?._id]).toStrictEqual([undefined, user._id]);
  });

  it.each([undefined, '', 'unknown'])('should find nothing with the secret %j', async (userSecret) => {
    const { conversation } = await openConversation(DETAILS);

    const found = await findConversation({ conversationId: String(conversation._id), userSecret });

    expect(found).toStrictEqual({});
  });
});

describe('openConversation', () => {
  it('should save where the visitor comes from when it creates a conversation', async () => {
    const { conversation } = await openConversation({ ...DETAILS, origin: '  linkedin ' });

    const saved = await ConversationModel.findById(conversation._id).lean();
    expect(saved).toMatchObject({ ip: { address: '10.70.0.1' }, origin: 'linkedin' });
  });

  it('should create nothing when the visitor goes on with a conversation', async () => {
    const visitor = await openConversation(DETAILS);
    const conversations = await ConversationModel.countDocuments();

    await openConversation({ ...DETAILS, ...visitor });

    expect(await ConversationModel.countDocuments()).toBe(conversations);
  });

  it('should add the new conversation to those of the user when they come back', async () => {
    const { conversation: first, user } = await openConversation(DETAILS);

    const { conversation: second } = await openConversation({ ...DETAILS, user });

    const saved = await UserModel.findById(user._id).lean();
    expect(saved?.conversations).toStrictEqual([first._id, second._id]);
  });
});
