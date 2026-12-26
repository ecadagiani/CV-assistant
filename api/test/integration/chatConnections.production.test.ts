/** In production every connection comes from nginx, which writes the address of the visitor in X-Forwarded-For. */
import { describe, expect, it, vi } from 'vitest';

import { PAYLOADS } from '#resources/constants/payloads.ts';

import { USER_MESSAGE_TYPE } from '../../src/constants.ts';
import { clearBanCache } from '../../src/controllers/banController.ts';
import { BanModel } from '../../src/models/ban.ts';
import { answersDuring, firstEvent, nextEvent } from './helpers/chatEvents.ts';
import { openSocket, useChatServer } from './helpers/chatServer.ts';
import { useTestDatabase } from './helpers/database.ts';
import { createVisitor } from './helpers/visitor.ts';

vi.mock('../../src/config.ts', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  IS_PRODUCTION: true,
}));
vi.mock('../../src/utils/logger.ts'); // it writes to CloudWatch in production

useTestDatabase();
useChatServer();

describe('a visitor behind the proxy', () => {
  it('should not be blocked by the connections of another one', async () => {
    const ids = await createVisitor();
    const events = await Promise.all(Array.from({ length: 11 }, () => firstEvent(openSocket(ids, '203.0.113.1'))));

    const eventOfAnother = await firstEvent(openSocket(ids, '203.0.113.2'));

    expect(events.filter((event) => event === 'blocked')).toHaveLength(1);
    expect(eventOfAnother).toBe('ready');
  });

  it('should be ignored when their current address is banned', async () => {
    await BanModel.create({ reason: 'test', type: 'IP', value: '203.0.113.66' });
    clearBanCache();
    const ids = await createVisitor({ ipAddress: '10.5.0.1' });
    const socket = openSocket(ids, '203.0.113.66');
    await nextEvent(socket, 'ready');

    const answers = answersDuring(socket, 500);
    socket.emit('send_userMessage', {
      content: { payload: PAYLOADS.SUMMARY, text: 'Summary' },
      type: USER_MESSAGE_TYPE.DEFAULT,
    });

    expect(await answers).toStrictEqual([]);
  });
});
