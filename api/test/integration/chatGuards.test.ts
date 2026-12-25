/** The messages that the chat does not answer: those of a banned visitor, and those that come too fast. */
import type { ServerResponses } from '@cv-assistant/contract/payloads.ts';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PAYLOADS } from '#resources/constants/payloads.ts';

import { USER_MESSAGE_TYPE } from '../../src/constants.ts';
import { clearBanCache } from '../../src/controllers/banController.ts';
import { BanModel } from '../../src/models/ban.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import { answersDuring, contentOf, EVENT_TIMEOUT_MS } from './helpers/chatEvents.ts';
import { useChatServer } from './helpers/chatServer.ts';
import { useTestDatabase } from './helpers/database.ts';
import { click, connectVisitor } from './helpers/visitor.ts';

useTestDatabase();
useChatServer();

const SUMMARY_BUTTON = { payload: PAYLOADS.SUMMARY, text: 'Summary' };
const SUMMARY_MESSAGE = { content: SUMMARY_BUTTON, type: USER_MESSAGE_TYPE.DEFAULT };
const SILENCE_MS = 500;

describe('a message of a banned visitor', () => {
  beforeEach(() => {
    clearBanCache(); // the API reads the active bans every 30 seconds at most
  });

  it.each([
    ['their IP', { type: 'IP', value: '10.0.0.66' }, { ipAddress: '10.0.0.66' }],
    [
      'their IP, until a date to come',
      { expiresAt: '2999-01-01', type: 'IP', value: '10.3.0.3' },
      { ipAddress: '10.3.0.3' },
    ],
    ['a pattern that their IP matches', { type: 'IP_REGEX', value: '^10\\.1\\.' }, { ipAddress: '10.1.2.3' }],
    ['their country, in another case', { type: 'COUNTRY', value: 'zz' }, { country: 'ZZ', ipAddress: '10.2.0.1' }],
  ] as const)('should be ignored, and not stored, when the ban is on %s', async (_target, ban, visitorOptions) => {
    await BanModel.create({ ...ban, reason: 'test' });
    const { conversationId, socket } = await connectVisitor(visitorOptions);

    const answers = answersDuring(socket, SILENCE_MS);
    socket.emit('send_userMessage', SUMMARY_MESSAGE);

    expect(await answers).toStrictEqual([]);
    expect(await MessageModel.countDocuments({ conversation: conversationId })).toBe(0);
  });

  it.each([
    ['is not active', { active: false, value: '10.3.0.1' }],
    ['has expired', { expiresAt: '2026-01-01', value: '10.3.0.2' }],
  ])('should be answered when the ban on their IP %s', async (_state, ban) => {
    await BanModel.create({ ...ban, reason: 'test', type: 'IP' });
    const visitor = await connectVisitor({ ipAddress: ban.value });

    const { answer } = await click(visitor, SUMMARY_BUTTON);

    expect(contentOf(answer.responses[0])).toBe('Robin Example builds fictional software.');
  });
});

describe('five messages at once', () => {
  it('should get one answer and one warning', async () => {
    const { socket } = await connectVisitor({ ipAddress: '10.4.0.1' });
    const answers: ServerResponses[] = [];
    socket.on('send_responses', (answer: ServerResponses) => answers.push(answer));

    for (let index = 0; index < 5; index += 1) socket.emit('send_userMessage', SUMMARY_MESSAGE);
    await vi.waitFor(() => {
      expect(answers).toHaveLength(2);
    }, EVENT_TIMEOUT_MS);

    expect(await answersDuring(socket, SILENCE_MS)).toStrictEqual([]);
    // The 1st is answered. The 2nd and the 3rd come before that answer, so they are ignored. The 4th is over the limit of
    // 3 messages in 4 seconds, which the chat says once: the 5th gets nothing. The warning can come before the answer
    expect(answers.map(({ responses }) => contentOf(responses[0])).sort()).toStrictEqual([
      'Robin Example builds fictional software.',
      'You are sending messages too fast.',
    ]);
  });
});
