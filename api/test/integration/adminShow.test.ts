/** The page of one document in the admin, with the documents that it leads to. */
import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';

import { ConversationModel } from '../../src/models/conversation.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import { UserModel } from '../../src/models/user.ts';
import { useAdminApi } from './helpers/adminClient.ts';
import { useTestDatabase } from './helpers/database.ts';

useTestDatabase();
const admin = useAdminApi();

describe('GET /api/admin/:collection/:id', () => {
  it('should give a user with their conversations, and a conversation with its messages', async () => {
    const user = await UserModel.create({});
    const message = await MessageModel.create({ questionId: 'Q_HELLO', responseId: 'R_HELLO', responses: [] });
    const conversation = await ConversationModel.create({ messages: [message._id], user: user._id });
    await UserModel.updateOne({ _id: user._id }, { conversations: [conversation._id] });

    const { body: shownUser } = await admin.json<{ conversations: object[] }>(`/users/${String(user._id)}`);
    const { body: shownConversation } = await admin.json<{ messages: object[] }>(
      `/conversations/${String(conversation._id)}`,
    );

    const [firstConversation = {}] = shownUser.conversations;
    expect(Object.keys(firstConversation).sort()).toStrictEqual(['_id', 'createdAt', 'messages', 'updatedAt']);
    expect(shownConversation.messages).toStrictEqual([
      { _id: String(message._id), questionId: 'Q_HELLO', responseId: 'R_HELLO' },
    ]);
  });

  it('should give the secret of a user, which the link to their chat needs', async () => {
    const user = await UserModel.create({ secret: 'secret-1' });

    const { body } = await admin.json<{ secret: unknown }>(`/users/${String(user._id)}`);

    expect(body.secret).toBe('secret-1');
  });

  it('should give a message with the ids of its knowledge entries', async () => {
    const knowledgeId = new Types.ObjectId();
    const message = await MessageModel.create({ knowledges: [knowledgeId], responseId: 'R_LLM' });

    const { body } = await admin.json<{ knowledges: unknown }>(`/messages/${String(message._id)}`);

    expect(body.knowledges).toStrictEqual([String(knowledgeId)]);
  });

  it('should give a message with the tools that the LLM called', async () => {
    const toolCalls = [{ input: { query: 'Robin' }, name: 'search_knowledge' }];
    const message = await MessageModel.create({ responseId: 'R_LLM', toolCalls });

    const { body } = await admin.json<{ toolCalls: unknown }>(`/messages/${String(message._id)}`);

    expect(body.toolCalls).toStrictEqual(toolCalls);
  });

  it('should answer 400 when the id is not one, and 404 when no document has it', async () => {
    const { status: invalidId } = await admin.call('/messages/not-an-id');
    const { status: unknownId } = await admin.call(`/messages/${String(new Types.ObjectId())}`);

    expect(invalidId).toBe(400);
    expect(unknownId).toBe(404);
  });
});
