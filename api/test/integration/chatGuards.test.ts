import type { ServerResponses } from '@cv-assistant/contract/payloads.ts';

/**
 * What stops a message before it is answered: banned IPs and countries, the reply rate limits,
 * and invalid payloads. Played over a real socket, see chat.test.ts.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PAYLOADS } from '#resources/constants/payloads.ts';

import { USER_MESSAGE_TYPE } from '../../src/constants.ts';
import { clearBanCache } from '../../src/controllers/ipController.ts';
import { BanModel } from '../../src/models/ban.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import {
  ask,
  connectSocket,
  connectVisitor,
  contentOf,
  createVisitor,
  EVENT_TIMEOUT_MS,
  eventsDuring,
  nextEvent,
  openSocket,
  resetConnectionLimit,
  useChatServer,
} from './helpers/chatClient.ts';
import { useTestDatabase } from './helpers/database.ts';

useTestDatabase();
useChatServer();

const SUMMARY = { content: { payload: PAYLOADS.SUMMARY, text: 'Summary' }, type: USER_MESSAGE_TYPE.DEFAULT };
const SILENCE_MS = 500;

beforeEach(() => {
  // isIpBanned caches the active bans for 30 seconds
  clearBanCache();
});

describe('banned visitors', () => {
  it('drops the messages of a banned IP without answering or saving them', async () => {
    await BanModel.create({ reason: 'test', type: 'IP', value: '10.0.0.66' });
    const { conversationId, socket } = await connectVisitor({ ipAddress: '10.0.0.66' });

    const received = eventsDuring(socket, SILENCE_MS);
    socket.emit('send_userMessage', SUMMARY);

    expect(await received).toStrictEqual([]);
    expect(await MessageModel.countDocuments({ conversation: conversationId })).toBe(0);
  });

  it('matches the IP against the IP_REGEX bans', async () => {
    await BanModel.create({ reason: 'test', type: 'IP_REGEX', value: '^10\\.1\\.' });
    const { conversationId, socket } = await connectVisitor({ ipAddress: '10.1.2.3' });

    const received = eventsDuring(socket, SILENCE_MS);
    socket.emit('send_userMessage', SUMMARY);

    expect(await received).toStrictEqual([]);
    expect(await MessageModel.countDocuments({ conversation: conversationId })).toBe(0);
  });

  it('drops the messages of a banned country, whatever its case', async () => {
    await BanModel.create({ reason: 'test', type: 'COUNTRY', value: 'zz' });
    const { conversationId, socket } = await connectVisitor({ country: 'ZZ', ipAddress: '10.2.0.1' });

    const received = eventsDuring(socket, SILENCE_MS);
    socket.emit('send_userMessage', SUMMARY);

    expect(await received).toStrictEqual([]);
    expect(await MessageModel.countDocuments({ conversation: conversationId })).toBe(0);
  });

  it('ignores an inactive ban', async () => {
    await BanModel.create({ active: false, reason: 'test', type: 'IP', value: '10.3.0.1' });
    const visitor = await connectVisitor({ ipAddress: '10.3.0.1' });

    const answer = await ask(visitor, SUMMARY.content);

    expect(contentOf(answer.responses[0])).toBe('Robin Example builds fictional software.');
  });

  it('ignores a ban that has expired', async () => {
    await BanModel.create({ expiresAt: '2026-01-01', reason: 'test', type: 'IP', value: '10.3.0.2' });
    const visitor = await connectVisitor({ ipAddress: '10.3.0.2' });

    const answer = await ask(visitor, SUMMARY.content);

    expect(contentOf(answer.responses[0])).toBe('Robin Example builds fictional software.');
  });

  it('drops the messages of an IP whose ban expires later', async () => {
    await BanModel.create({ expiresAt: '2999-01-01', reason: 'test', type: 'IP', value: '10.3.0.3' });
    const { conversationId, socket } = await connectVisitor({ ipAddress: '10.3.0.3' });

    const received = eventsDuring(socket, SILENCE_MS);
    socket.emit('send_userMessage', SUMMARY);

    expect(await received).toStrictEqual([]);
    expect(await MessageModel.countDocuments({ conversation: conversationId })).toBe(0);
  });
});

describe('rate limits', () => {
  it('answers the first of a burst of messages, warns once on the fourth, then stays silent', async () => {
    const { socket } = await connectVisitor({ ipAddress: '10.4.0.1' });

    const answers: ServerResponses[] = [];
    socket.on('send_responses', (answer: ServerResponses) => answers.push(answer));
    for (let index = 0; index < 5; index += 1) socket.emit('send_userMessage', SUMMARY);
    await vi.waitFor(
      () => {
        expect(answers).toHaveLength(2);
      },
      { timeout: EVENT_TIMEOUT_MS },
    );
    expect(await eventsDuring(socket, SILENCE_MS)).toStrictEqual([]); // and no third one

    // 1st: answered. 2nd and 3rd: dropped by the one-reply-at-a-time lock while the 1st is processed.
    // 4th: over the limit of 3 messages per 4 seconds, warned. 5th: blocked silently.
    // The warning usually arrives before the answer: the order is not part of the contract.
    expect(answers.map((answer) => contentOf(answer.responses[0])).sort()).toStrictEqual([
      'Robin Example builds fictional software.',
      'You are sending messages too fast.',
    ]);
  });
});

describe('invalid messages', () => {
  it.each([
    ['a string', 'hello'],
    ['a message without type', { content: { text: 'hello' } }],
    ['an unknown type', { content: { text: 'hello' }, type: 'NOT_A_MESSAGE_TYPE' }],
  ])('answers %s with the error response, and saves it in the conversation', async (_label, payload) => {
    const { conversationId, socket } = await connectVisitor({ ipAddress: '10.5.0.1' });

    const answerPromise = nextEvent(socket);
    socket.emit('send_userMessage', payload);
    const answer = await answerPromise;

    expect(contentOf(answer.responses[0])).toBe('An error occurred.');
    await expect
      .poll(() => MessageModel.countDocuments({ conversation: conversationId, responseId: 'R_ERROR' }), {
        timeout: EVENT_TIMEOUT_MS,
      })
      .toBe(1);
  });
});

describe('connections', () => {
  it('refuses the 11th connection of an IP within a second', async () => {
    const { conversationId, userId } = await createVisitor();
    await connectSocket(conversationId, userId); // starts from an empty count

    const sockets = Array.from({ length: 10 }, () => openSocket(conversationId, userId));
    const outcomes = await Promise.all(
      sockets.map(
        (socket) =>
          new Promise<string>((resolve) => {
            socket.once('ready', () => {
              resolve('ready');
            });
            socket.once('blocked', () => {
              resolve('blocked');
            });
          }),
      ),
    );

    expect(outcomes.filter((outcome) => outcome === 'ready')).toHaveLength(9);
    expect(outcomes.filter((outcome) => outcome === 'blocked')).toHaveLength(1);
  });

  it.each<[string, { conversationId?: unknown; userId?: unknown }]>([
    ['an unknown user', { conversationId: '000000000000000000000000', userId: '000000000000000000000000' }],
    ['no userId', { userId: '' }],
    ['no conversationId', { conversationId: '' }],
    ['an operator object as userId', { userId: { $ne: null } }],
    ['an operator object as conversationId', { conversationId: { $ne: null } }],
    ['a malformed conversationId', { conversationId: 'abc' }],
  ])('disconnects a socket with %s, without a ready or blocked event', async (_label, auth) => {
    const visitor = await createVisitor();
    await resetConnectionLimit(); // the previous test spent the connection limit
    // the ids as a visitor may send them, whatever their type
    const socket = openSocket(
      (auth.conversationId ?? visitor.conversationId) as string,
      (auth.userId ?? visitor.userId) as string,
    );
    const events: string[] = [];
    socket.on('ready', () => events.push('ready'));
    socket.on('blocked', () => events.push('blocked'));

    await new Promise<void>((resolve) => {
      socket.once('disconnect', () => {
        resolve();
      });
    });

    expect(socket.connected).toBe(false);
    expect(events).toStrictEqual([]);
  });
  it.each([
    ['an operator object', { conversationId: { $ne: null } }],
    ['a malformed conversationId', { conversationId: 'abc' }],
    ['no payload', null],
  ])('disconnects on a send_init with %s, without answering, and keeps serving', async (_label, payload) => {
    const other = await connectVisitor();
    const visitor = await connectVisitor();
    const received = eventsDuring(visitor.socket, SILENCE_MS);
    const disconnected = new Promise<void>((resolve) => {
      visitor.socket.once('disconnect', () => {
        resolve();
      });
    });

    visitor.socket.emit('send_init', payload);

    await disconnected;
    expect(await received).toStrictEqual([]);
    expect(other.socket.connected).toBe(true);
    expect((await ask(other, SUMMARY.content)).responses).not.toHaveLength(0);
  });
});
