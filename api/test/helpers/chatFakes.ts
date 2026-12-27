/**
 * Data for the unit tests of the chat. Each function fills the fields that the test does not name, and computes nothing.
 * The documents are plain objects with the fields that the chat reads, and a spy for `save`.
 */
import { Types } from 'mongoose';
import { vi } from 'vitest';

import type { VisitorSocket } from '../../src/chat/index.ts';
import type { ChatContext, ChatMessage, ChatSocket } from '../../src/chat/types.ts';
import type { PopulatedConversation } from '../../src/models/conversation.ts';
import type { Message } from '../../src/models/message/index.ts';

export const CONVERSATION_ID = new Types.ObjectId('0000000000000000000000c1');
export const MESSAGE_ID = new Types.ObjectId('0000000000000000000000e1');
export const USER_ID = new Types.ObjectId('0000000000000000000000a1');

type MessageFields = { _id?: Types.ObjectId } & Partial<Message>;

export function fakeMessage(fields: MessageFields = {}): ChatMessage {
  return {
    _id: MESSAGE_ID,
    buttons: [],
    createdAt: new Date('2026-01-01T10:00:00Z'),
    knowledges: [],
    language: 'en',
    responses: [],
    save: vi.fn(),
    toolCalls: [],
    userMessage: { content: {}, type: 'DEFAULT' },
    ...fields,
  } as unknown as ChatMessage;
}

/** A text typed by the visitor. */
export function textMessage(text: string, fields: MessageFields = {}): ChatMessage {
  return fakeMessage({ userMessage: { content: { text }, type: 'DEFAULT' }, ...fields });
}

/** A click on a button. */
export function payloadMessage(payload: string, fields: MessageFields = {}): ChatMessage {
  return fakeMessage({ userMessage: { content: { payload, text: '' }, type: 'DEFAULT' }, ...fields });
}

export function fakeConversation(fields: Partial<PopulatedConversation> = {}): PopulatedConversation {
  return {
    _id: CONVERSATION_ID,
    ip: { address: '10.0.0.1' },
    language: 'en',
    messages: [],
    save: vi.fn(),
    user: { _id: USER_ID, conversations: [], secret: 'secret-1' },
    ...fields,
  } as unknown as PopulatedConversation;
}

export function fakeSocket(): ChatSocket {
  return { address: '10.0.0.1', sendResponses: vi.fn(), sendStream: vi.fn() };
}

/** The Socket.IO socket of a page, with the spies that tell what it received. By default, the page sends what it got. */
export function fakeVisitorSocket(
  auth: Record<string, unknown> = { conversationId: String(CONVERSATION_ID), userSecret: 'secret-1' },
) {
  const disconnect = vi.fn();
  const emit = vi.fn();
  const socket = { disconnect, emit, handshake: { address: '10.0.0.1', auth, headers: {} }, on: vi.fn() };
  return { disconnect, emit, socket: socket as unknown as VisitorSocket };
}

export function fakeContext(fields: Partial<ChatContext> = {}): ChatContext {
  return { conversation: fakeConversation(), message: fakeMessage(), socket: fakeSocket(), ...fields };
}

/** A parameter found by Dialogflow, as `parameters.fields` holds it. */
export function stringParameter(name: string, value: string): Record<string, { stringValue: string }> {
  return { [name]: { stringValue: value } };
}
