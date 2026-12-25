/** A visitor of the chat, and what they do on the page. */
import type { Socket } from 'socket.io-client';

import { Types } from 'mongoose';
import { expect, vi } from 'vitest';

import { USER_MESSAGE_TYPE } from '../../../src/constants.ts';
import { rateLimiters } from '../../../src/infra/rateLimiters.ts';
import { ConversationModel } from '../../../src/models/conversation.ts';
import { MessageModel } from '../../../src/models/message/index.ts';
import { UserModel } from '../../../src/models/user.ts';
import { EVENT_TIMEOUT_MS, nextReply } from './chatEvents.ts';
import { connectSocket } from './chatServer.ts';

export type Visitor = { conversationId: string; socket: Socket; userId: string };

type VisitorOptions = { country?: string; ipAddress?: string; language?: string };

/** Stores a visitor and their conversation, as POST /api/start does. */
export async function createVisitor({
  country,
  ipAddress = nextIpAddress(),
  language = 'en',
}: VisitorOptions = {}): Promise<{ conversationId: string; userId: string }> {
  const user = await UserModel.create({});
  const conversation = await ConversationModel.create({
    ip: { address: ipAddress, country },
    language,
    user: user._id,
  });
  user.conversations.push(conversation._id);
  await user.save();
  return { conversationId: String(conversation._id), userId: String(user._id) };
}

export async function connectVisitor(options: VisitorOptions = {}): Promise<Visitor> {
  const ids = await createVisitor(options);
  return { ...ids, socket: await connectSocket(ids) };
}

let visitorCount = 0;

/** Every visitor has an address of their own: the LLM quota and the bans go by IP. */
function nextIpAddress(): string {
  visitorCount += 1;
  return `10.250.${String(Math.floor(visitorCount / 250))}.${String(visitorCount % 250)}`;
}

/** Opens the page on the conversation of the visitor. The reply is the greeting. */
export function openPage(visitor: Visitor, language?: string) {
  return exchange(visitor, 'send_init', { conversationId: visitor.conversationId, language });
}

/** Sends a question that the visitor types. */
export function ask(visitor: Visitor, question: string) {
  return sendMessage(visitor, { content: { text: question }, type: USER_MESSAGE_TYPE.DEFAULT });
}

/** Sends what a click on a button does. */
export function click(visitor: Visitor, button: { payload: string; text: string }) {
  return sendMessage(visitor, { content: button, type: USER_MESSAGE_TYPE.DEFAULT });
}

/** Sends any message, even one that the page never would. */
export async function sendMessage(visitor: Visitor, message: unknown) {
  await waitForReplyLock(visitor.userId);
  return exchange(visitor, 'send_userMessage', message);
}

/** The chat ignores a message sent before the previous one is answered. A visitor never types that fast, a test does. */
async function waitForReplyLock(userId: string): Promise<void> {
  await vi.waitFor(async () => {
    const limit = await rateLimiters.replyPerUser.memory.get(userId);
    expect(limit?.consumedPoints ?? 0).toBeLessThanOrEqual(0);
  }, EVENT_TIMEOUT_MS);
}

/** Gives the whole reply, with the message that MongoDB holds in the end. */
async function exchange({ conversationId, socket }: Visitor, event: string, payload: unknown) {
  const before = new Types.ObjectId();
  const reply = nextReply(socket);
  socket.emit(event, payload);
  const received = await reply;

  // the chat sends its answer, then stores it
  const saved = await vi.waitFor(
    async () => {
      const message = await MessageModel.findOne({ _id: { $gt: before }, conversation: conversationId }).lean();
      if (!message?.responseId) throw new Error('The answer is not stored');
      return message;
    },
    { interval: 10, timeout: EVENT_TIMEOUT_MS },
  );
  return { ...received, saved };
}
