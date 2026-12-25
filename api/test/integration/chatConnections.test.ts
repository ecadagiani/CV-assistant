/** The pages that the chat turns away. A page connects, then opens, with the ids that POST /api/start gave it. */
import { describe, expect, it } from 'vitest';

import { PAYLOADS } from '#resources/constants/payloads.ts';

import { answersDuring, firstEvent, nextEvent } from './helpers/chatEvents.ts';
import { connectSocket, openSocket, resetConnectionLimit, useChatServer } from './helpers/chatServer.ts';
import { useTestDatabase } from './helpers/database.ts';
import { click, connectVisitor, createVisitor } from './helpers/visitor.ts';

useTestDatabase();
useChatServer();

const UNKNOWN_ID = '000000000000000000000000';

describe('a new connection', () => {
  it('should be blocked when it is the 11th of an IP within a second', async () => {
    const ids = await createVisitor();
    await connectSocket(ids); // the 1st one, on a fresh count

    const events = await Promise.all(Array.from({ length: 10 }, () => firstEvent(openSocket(ids))));

    expect(events.filter((event) => event === 'ready')).toHaveLength(9);
    expect(events.filter((event) => event === 'blocked')).toHaveLength(1);
  });

  it('should count with the others of its IP when it claims another address', async () => {
    const ids = await createVisitor();
    await resetConnectionLimit();

    const events = await Promise.all(
      Array.from({ length: 11 }, (_, index) => firstEvent(openSocket(ids, `203.0.113.${String(index)}`))),
    );

    expect(events.filter((event) => event === 'blocked')).toHaveLength(1);
  });

  it.each([
    ['an unknown user', { conversationId: UNKNOWN_ID, userId: UNKNOWN_ID }],
    ['no userId', { userId: '' }],
    ['no conversationId', { conversationId: '' }],
    ['a MongoDB operator as userId', { userId: { $ne: null } }],
    ['a MongoDB operator as conversationId', { conversationId: { $ne: null } }],
    ['a malformed conversationId', { conversationId: 'abc' }],
  ])('should be closed without a word when the page sends %s', async (_ids, wrongIds) => {
    const ids = await createVisitor();
    await resetConnectionLimit();
    const socket = openSocket({ ...ids, ...wrongIds });
    const events: string[] = [];
    socket.onAny((event: string) => events.push(event));

    await nextEvent(socket, 'disconnect');

    expect(socket.connected).toBe(false);
    expect(events).toStrictEqual([]);
  });
});

describe('a page that opens', () => {
  it.each([
    ['a MongoDB operator as conversationId', { conversationId: { $ne: null } }],
    ['a malformed conversationId', { conversationId: 'abc' }],
    ['nothing', null],
  ])('should be disconnected alone, without an answer, when it sends %s', async (_ids, payload) => {
    const other = await connectVisitor();
    const { socket } = await connectVisitor();

    const answers = answersDuring(socket, 500);
    const disconnected = nextEvent(socket, 'disconnect');
    socket.emit('send_init', payload);
    await disconnected;

    expect(await answers).toStrictEqual([]);
    expect(other.socket.connected).toBe(true);
    const { answer } = await click(other, { payload: PAYLOADS.SUMMARY, text: 'Summary' });
    expect(answer.responses).not.toHaveLength(0);
  });
});
