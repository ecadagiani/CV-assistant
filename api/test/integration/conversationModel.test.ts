/** Methods and delete hooks of the Conversation and User models (src/models). */
import { describe, expect, it } from 'vitest';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { ConversationModel } from '../../src/models/conversation.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import { UserModel } from '../../src/models/user.ts';
import { useTestDatabase } from './helpers/database.ts';

useTestDatabase();

async function createConversationWithMessages(responseIds: string[]) {
  const user = await UserModel.create({});
  const conversation = await ConversationModel.create({ ip: { address: '10.50.0.1' }, user: user._id });
  for (const [index, responseId] of responseIds.entries()) {
    const message = await MessageModel.create({
      conversation: conversation._id,
      createdAt: new Date(2026, 0, 1, 0, index),
      responseId,
    });
    conversation.messages.push(message._id);
  }
  await conversation.save();
  user.conversations.push(conversation._id);
  await user.save();
  return { conversation, user };
}

describe('Conversation', () => {
  it('finds the last message with a response, skipping R_EMPTY and the current message', async () => {
    const { conversation } = await createConversationWithMessages([
      RESPONSE_ID.R_FIRST_WELCOME,
      RESPONSE_ID.R_SUMMARY,
      RESPONSE_ID.R_EMPTY,
      RESPONSE_ID.R_HOBBIES,
    ]);
    const current = conversation.messages[3] ?? null;

    const last = await conversation.findLastMessageNotEmpty(current);

    expect(last?.responseId).toBe(RESPONSE_ID.R_SUMMARY);
  });

  it('lists the previous messages with a response, oldest first', async () => {
    const { conversation } = await createConversationWithMessages([
      RESPONSE_ID.R_FIRST_WELCOME,
      RESPONSE_ID.R_EMPTY,
      RESPONSE_ID.R_SUMMARY,
    ]);

    const previous = await conversation.findPreviousMessagesNotEmpty(null);

    expect(previous?.map((message) => message.responseId)).toStrictEqual([
      RESPONSE_ID.R_FIRST_WELCOME,
      RESPONSE_ID.R_SUMMARY,
    ]);
  });

  it('caches both lookups until the conversation gets a new message', async () => {
    const { conversation } = await createConversationWithMessages([RESPONSE_ID.R_SUMMARY]);
    expect((await conversation.findLastMessageNotEmpty(null))?.responseId).toBe(RESPONSE_ID.R_SUMMARY);

    const added = await MessageModel.create({ conversation: conversation._id, responseId: RESPONSE_ID.R_HOBBIES });
    expect((await conversation.findLastMessageNotEmpty(null))?.responseId).toBe(RESPONSE_ID.R_SUMMARY);

    conversation.messages.push(added._id);
    expect((await conversation.findLastMessageNotEmpty(null))?.responseId).toBe(RESPONSE_ID.R_HOBBIES);
  });

  it('returns undefined from findPreviousMessagesNotEmpty right after findLastMessageNotEmpty (shared cache key)', async () => {
    // Characterization of a latent bug: both methods mark the cache fresh with the same
    // messagesLength key, so the second one skips its query. The chat never calls them in this
    // order today: findLastMessageNotEmpty runs on send_init, and a reply adds a message first.
    const { conversation } = await createConversationWithMessages([RESPONSE_ID.R_SUMMARY]);
    await conversation.findLastMessageNotEmpty(null);

    expect(await conversation.findPreviousMessagesNotEmpty(null)).toBeUndefined();
  });

  it('deletes the messages with the conversation', async () => {
    const { conversation } = await createConversationWithMessages([RESPONSE_ID.R_SUMMARY, RESPONSE_ID.R_HOBBIES]);

    await ConversationModel.findOneAndDelete({ _id: conversation._id });

    expect(await MessageModel.countDocuments({ conversation: conversation._id })).toBe(0);
  });
});

describe('User', () => {
  it('deletes the conversations and their messages with the user', async () => {
    const { conversation, user } = await createConversationWithMessages([RESPONSE_ID.R_SUMMARY]);

    await UserModel.findOneAndDelete({ _id: user._id });

    expect(await ConversationModel.exists({ _id: conversation._id })).toBeNull();
    expect(await MessageModel.countDocuments({ conversation: conversation._id })).toBe(0);
  });
});
