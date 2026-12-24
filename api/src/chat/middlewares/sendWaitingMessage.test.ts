import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeContext, fakeSocket } from '../../../test/helpers/chatFakes.ts';
import { initI18n } from '../../infra/i18n.ts';
import { sendWaitingMessage } from './sendWaitingMessage.ts';

beforeAll(initI18n);
beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('sendWaitingMessage', () => {
  it('should ask for patience when the answer takes more than 3 seconds', async () => {
    const socket = fakeSocket();

    void sendWaitingMessage(fakeContext({ socket }), () => new Promise(() => undefined));
    await vi.advanceTimersByTimeAsync(3000);

    expect(socket.sendResponses).toHaveBeenCalledExactlyOnceWith({
      keepWaiting: true,
      responses: [expect.objectContaining({ content: 'Let me think...', type: 'TEXT_RESPONSE' })],
    });
  });

  it('should stay silent when the answer comes sooner', async () => {
    const socket = fakeSocket();

    await sendWaitingMessage(fakeContext({ socket }), vi.fn());
    await vi.advanceTimersByTimeAsync(3000);

    expect(socket.sendResponses).not.toHaveBeenCalled();
  });

  it('should stay silent when the answer fails sooner', async () => {
    const socket = fakeSocket();

    const answer = sendWaitingMessage(fakeContext({ socket }), () => Promise.reject(new Error('down')));
    await Promise.allSettled([answer, vi.advanceTimersByTimeAsync(3000)]);

    await expect(answer).rejects.toThrow('down');
    expect(socket.sendResponses).not.toHaveBeenCalled();
  });
});
