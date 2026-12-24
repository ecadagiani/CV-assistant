import type { Language } from '@cv-assistant/contract/constants.ts';
import type { Types } from 'mongoose';

import type { PopulatedConversation } from '../models/conversation.ts';
import type { IpData } from './ipController.ts';

import { ConversationModel } from '../models/conversation.ts';
import { UserModel } from '../models/user.ts';
import { logInfo } from '../utils/logger.ts';
import { getSetting } from './settingController/index.ts';

/** A conversation with its messages. */
type LoadedConversation = Pick<PopulatedConversation, '_id' | 'ip' | 'messages'>;

/** A user with their conversations, the oldest first. */
type LoadedUser = { _id: Types.ObjectId; conversations: LoadedConversation[] };

type KnownVisitor = { conversation?: LoadedConversation | undefined; user?: LoadedUser | undefined };

type ConversationDetails = {
  ip: string | undefined;
  language: Language;
  location: Partial<IpData> | undefined;
  /** The `o` query parameter of the page. */
  origin: string;
  userAgent: string | undefined;
};

/** Finds the user of a visitor who comes back, and the conversation that they go on with. */
export async function findConversation({
  allConversations,
  conversationId,
  userId,
}: {
  /** Without a conversation id, goes on with the last conversation instead of a new one. */
  allConversations: boolean;
  conversationId: string | undefined;
  userId: string | undefined;
}): Promise<KnownVisitor> {
  const user = await findUser(userId ?? (await findOwnerId(conversationId)));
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
  return { conversation: created, user: { _id: owner._id, conversations: [...owner.conversations, created] } };
}

/** The link to a conversation holds its id, without the one of its user. */
async function findOwnerId(conversationId: string | undefined): Promise<Types.ObjectId | undefined> {
  if (!conversationId) return undefined;
  const conversation = await ConversationModel.findById(conversationId);
  return conversation?.user;
}

async function findUser(id: string | Types.ObjectId | undefined): Promise<LoadedUser | null> {
  if (!id) return null;
  return UserModel.findById(id)
    .populate<{ conversations: LoadedConversation[] }>({ path: 'conversations', populate: 'messages' })
    .exec();
}

async function createUser(): Promise<LoadedUser> {
  const user = await UserModel.create({});
  logInfo({ userId: user._id }, 'user created');
  return { _id: user._id, conversations: [] };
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
