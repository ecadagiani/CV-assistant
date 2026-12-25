import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeContext, fakeSocket } from '../../../test/helpers/chatFakes.ts';
import { getSetting } from '../../controllers/settingController/index.ts';
import { initI18n } from '../../infra/i18n.ts';
import { askForPatience } from './askForPatience.ts';

beforeAll(initI18n);
beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('askForPatience', () => {
  it('should ask for patience when the answer takes longer than WAITING_MESSAGE_TIMEOUT', async () => {
    vi.mocked(getSetting).mockResolvedValue(2000);
    const socket = fakeSocket();

    void askForPatience(fakeContext({ socket }), () => new Promise(() => undefined));
    await vi.advanceTimersByTimeAsync(2000);

    expect(socket.sendResponses).toHaveBeenCalledExactlyOnceWith({
      keepWaiting: true,
      responses: [expect.objectContaining({ content: 'Let me think...', type: 'TEXT_RESPONSE' })],
    });
  });

  it('should stay silent when the answer comes sooner', async () => {
    vi.mocked(getSetting).mockResolvedValue(2000);
    const socket = fakeSocket();

    await askForPatience(fakeContext({ socket }), vi.fn());
    await vi.advanceTimersByTimeAsync(2000);

    expect(socket.sendResponses).not.toHaveBeenCalled();
  });

  it('should stay silent when the answer fails sooner', async () => {
    vi.mocked(getSetting).mockResolvedValue(2000);
    const socket = fakeSocket();

    const answer = askForPatience(fakeContext({ socket }), () => Promise.reject(new Error('down')));
    await Promise.allSettled([answer, vi.advanceTimersByTimeAsync(2000)]);

    await expect(answer).rejects.toThrow('down');
    expect(socket.sendResponses).not.toHaveBeenCalled();
  });
});
