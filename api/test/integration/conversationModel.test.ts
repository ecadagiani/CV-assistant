/** The delete hooks of the Conversation and User models. */
import { describe, expect, it } from 'vitest';

import { ConversationModel } from '../../src/models/conversation.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import { UserModel } from '../../src/models/user.ts';
import { useTestDatabase } from './helpers/database.ts';

useTestDatabase();

/** A user with a conversation of two messages. */
async function createConversation() {
  const user = await UserModel.create({});
  const conversation = await ConversationModel.create({ user: user._id });
  const messages = await MessageModel.create([{ conversation: conversation._id }, { conversation: conversation._id }]);
  conversation.messages.push(...messages.map(({ _id }) => _id));
  await conversation.save();
  user.conversations.push(conversation._id);
  await user.save();
  return { conversation, user };
}

describe('Conversation', () => {
  it('deletes the messages with the conversation', async () => {
    const { conversation } = await createConversation();

    await ConversationModel.findOneAndDelete({ _id: conversation._id });

    expect(await MessageModel.countDocuments({ conversation: conversation._id })).toBe(0);
  });

  // the nightly clean deletes the users by their last update
  it('leaves the last update of the user as it was', async () => {
    const { conversation, user } = await createConversation();

    await ConversationModel.findOneAndDelete({ _id: conversation._id });

    const saved = await UserModel.findById(user._id);
    expect(saved?.updatedAt).toStrictEqual(user.updatedAt);
  });
});

describe('User', () => {
  it('deletes the conversations and their messages with the user', async () => {
    const { conversation, user } = await createConversation();

    await UserModel.findOneAndDelete({ _id: user._id });

    expect(await ConversationModel.exists({ _id: conversation._id })).toBeNull();
    expect(await MessageModel.countDocuments({ conversation: conversation._id })).toBe(0);
  });
});
