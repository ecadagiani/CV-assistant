import type { Language } from '@cv-assistant/contract/constants.ts';
import type { Types } from 'mongoose';

import type { Conversation, PopulatedConversation } from '../models/conversation.ts';

import { ConversationModel } from '../models/conversation.ts';
import { UserModel } from '../models/user.ts';
import { logInfo } from '../utils/logger.ts';
import { getSetting } from './settingController/index.ts';

/** A conversation with its messages. */
type LoadedConversation = Pick<PopulatedConversation, '_id' | 'ip' | 'messages'>;

/** A user with their conversations, the oldest first. */
type LoadedUser = { _id: Types.ObjectId; conversations: LoadedConversation[]; secret: string };

type KnownVisitor = { conversation?: LoadedConversation | undefined; user?: LoadedUser | undefined };

type ConversationDetails = {
  ip: string | undefined;
  language: Language;
  location: Conversation['ip'];
  /** The `o` query parameter of the page. */
  origin: string;
  userAgent: string | undefined;
};

/**
 * Finds the user of a visitor who comes back, and the conversation that they go on with. The only place that decides who
 * may open a conversation: a visitor who holds the secret of its user.
 */
export async function findConversation({
  allConversations = false,
  conversationId,
  userSecret,
}: {
  /** Without a conversation id, goes on with the last conversation instead of a new one. */
  allConversations?: boolean;
  conversationId: string | undefined;
  userSecret: string | undefined;
}): Promise<KnownVisitor> {
  const user = await findUser(userSecret);
  if (!user) return {};
  if (conversationId) return { conversation: user.conversations.find(({ _id }) => _id.equals(conversationId)), user };
  if (allConversations) return { conversation: user.conversations.at(-1), user };
  return { user };
}

/** Gives the conversation of a visitor who comes back. Creates one when there is none, and its user when they are new. */
export async function openConversation({
  conversation,
  user,
  ...details
}: ConversationDetails & KnownVisitor): Promise<{ conversation: LoadedConversation; user: LoadedUser }> {
  if (conversation && user) return { conversation, user };

  const owner = user ?? (await createUser());
  const created = await createConversation(owner._id, details);
  return {
    conversation: created,
    user: { _id: owner._id, conversations: [...owner.conversations, created], secret: owner.secret },
  };
}

async function findUser(secret: string | undefined): Promise<LoadedUser | null> {
  // without this line, a missing secret would match a user stored without one
  if (!secret) return null;
  return UserModel.findOne({ secret })
    .populate<{ conversations: LoadedConversation[] }>({ path: 'conversations', populate: 'messages' })
    .exec();
}

async function createUser(): Promise<LoadedUser> {
  const user = await UserModel.create({});
  logInfo({ userId: user._id }, 'user created');
  return { _id: user._id, conversations: [], secret: user.secret };
}

async function createConversation(
  userId: Types.ObjectId,
  { ip, language, location, origin, userAgent }: ConversationDetails,
): Promise<LoadedConversation> {
  const originMaxLength = await getSetting('ORIGIN_QUERY_MAX_LENGTH');
  const conversation = await ConversationModel.create({
    ip: { address: ip, ...location },
    language,
    origin: origin.trim().slice(0, originMaxLength),
    user: userId,
    userAgent,
  });
  await UserModel.updateOne({ _id: userId }, { $push: { conversations: conversation._id } });
  logInfo({ conversationId: conversation._id, userId }, 'conversation created');
  return { _id: conversation._id, messages: [] };
}
