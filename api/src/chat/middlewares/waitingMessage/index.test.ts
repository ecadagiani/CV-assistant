/** waitingMessage sends a waiting response when the rest of the chain is slow. */
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ChatMiddleware } from '../../../../test/helpers/chatFakes.ts';

import { fakeConversation, fakeMessage, fakeSocket, runMiddleware } from '../../../../test/helpers/chatFakes.ts';
import { TEST_SETTINGS } from '../../../../test/helpers/fakeSettings.ts';
import waitingMessageMiddleware from './index.js';

vi.mock(import('../../../controllers/responsesController/responses/index.ts'), () => ({
  getResponse: vi.fn(() => () => [{ content: 'Let me think...', type: 'TEXT_RESPONSE' as const }]),
}));

afterEach(() => {
  vi.useRealTimers();
});

describe('waitingMessage middleware', () => {
  it('sends the waiting message when the rest of the chain takes longer than WAITING_MESSAGE_TIMEOUT', async () => {
    vi.useFakeTimers();
    const socket = fakeSocket();
    const waitingTimeout = TEST_SETTINGS.WAITING_MESSAGE_TIMEOUT;
    const slowNext = vi.fn(() => new Promise<void>((resolve) => setTimeout(resolve, waitingTimeout + 2000)));

    const run = (waitingMessageMiddleware as ChatMiddleware)(socket, fakeConversation())(slowNext)(fakeMessage());
    await vi.advanceTimersByTimeAsync(waitingTimeout);
    expect(socket.sendResponses).toHaveBeenCalledExactlyOnceWith({
      keepWaiting: true,
      responses: [expect.objectContaining({ content: 'Let me think...', type: 'TEXT_RESPONSE' })],
    });
    await vi.advanceTimersByTimeAsync(2000);
    await run;
  });

  it('sends nothing when the chain answers in time', async () => {
    vi.useFakeTimers();
    const socket = fakeSocket();

    await runMiddleware(waitingMessageMiddleware, fakeMessage(), { socket });
    await vi.advanceTimersByTimeAsync(TEST_SETTINGS.WAITING_MESSAGE_TIMEOUT * 2);

    expect(socket.sendResponses).not.toHaveBeenCalled();
  });
});
