import { Types } from 'mongoose';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeContext, fakeMessage, fakeSocket } from '../../../test/helpers/chatFakes.ts';
import { logInfo } from '../../utils/logger.ts';
import { sendResponse } from './sendResponse.ts';

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-01-01T10:00:02Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('sendResponse', () => {
  it('should send the answer with its buttons and its input', async () => {
    const socket = fakeSocket();
    const message = fakeMessage({
      _id: new Types.ObjectId('0000000000000000000000e1'),
      buttons: [{ payload: 'summary', text: { en: 'Summary', fr: 'Résumé' } }],
      createdAt: new Date('2026-01-01T10:00:00Z'),
      input: { data: {}, type: 'DEFAULT' },
      language: 'fr',
      responses: [{ content: 'Bonjour', type: 'TEXT_RESPONSE' }],
    });

    await sendResponse(fakeContext({ message, socket }), vi.fn());

    expect(socket.sendResponses).toHaveBeenCalledExactlyOnceWith({
      buttons: [{ payload: 'summary', text: { en: 'Summary', fr: 'Résumé' } }],
      input: { data: {}, type: 'DEFAULT' },
      language: 'fr',
      responses: [
        {
          content: 'Bonjour',
          date: new Date('2026-01-01T10:00:00Z'),
          id: '0000000000000000000000e1_response0',
          isUser: false,
          type: 'TEXT_RESPONSE',
        },
      ],
    });
  });

  it('should store when the answer left', async () => {
    const message = fakeMessage();

    await sendResponse(fakeContext({ message }), vi.fn());

    expect(message.repliedAt).toStrictEqual(new Date('2026-01-01T10:00:02Z'));
    expect(message.save).toHaveBeenCalledOnce();
  });

  it('should keep the time when the text of the answer started to stream', async () => {
    const message = fakeMessage({ repliedAt: new Date('2026-01-01T10:00:01Z') });

    await sendResponse(fakeContext({ message }), vi.fn());

    expect(message.repliedAt).toStrictEqual(new Date('2026-01-01T10:00:01Z'));
  });

  it('should log the ids and the duration of the answer, without its text', async () => {
    const message = fakeMessage({
      _id: new Types.ObjectId('0000000000000000000000e1'),
      createdAt: new Date('2026-01-01T10:00:00Z'), // 2 seconds before the answer leaves
      questionId: 'Q_HOBBIES',
      responseId: 'R_HOBBIES',
      responses: [{ content: 'Robin enjoys fictional hiking.', type: 'TEXT_RESPONSE' }],
    });

    await sendResponse(fakeContext({ message }), vi.fn());

    expect(logInfo).toHaveBeenCalledExactlyOnceWith(expect.anything(), 'Answer sent', {
      durationMs: 2000,
      messageId: '0000000000000000000000e1',
      questionId: 'Q_HOBBIES',
      responseId: 'R_HOBBIES',
    });
  });
});
