import { describe, expect, it, vi } from 'vitest';

import { fakeConversation, fakeSocket, runMiddleware } from '../../../../test/helpers/chatFakes.ts';
import { isCountryBanned, isIpBanned } from '../../../controllers/ipController/index.ts';
import checkBanIpSocketMiddleware from './index.ts';

vi.mock(import('../../../controllers/ipController/index.ts'), () => ({
  isCountryBanned: vi.fn((country: null | string | undefined) => Promise.resolve(country === 'ZZ')),
  isIpBanned: vi.fn((ip: string | undefined) => Promise.resolve(ip === '10.66.0.1')),
}));

function run(conversationIp: Record<string, string>, socketAddress = '10.0.0.1') {
  const socket = { ...fakeSocket(), handshake: { address: socketAddress } };
  return runMiddleware(checkBanIpSocketMiddleware, 'message', {
    conversation: fakeConversation({ ip: conversationIp }),
    socket,
  });
}

describe('checkBanIp middleware', () => {
  it('lets the message of an allowed visitor pass', async () => {
    expect((await run({ address: '10.0.0.1', country: 'FR' })).passed).toBe('message');
  });

  it.each([
    ['the IP saved in the conversation', { address: '10.66.0.1' }, '10.0.0.1'],
    ['the IP of the socket', { address: '10.0.0.1' }, '10.66.0.1'],
    ['the country of the conversation', { address: '10.0.0.1', country: 'ZZ' }, '10.0.0.1'],
  ])('stops the chain on a ban of %s', async (_label, ip, socketAddress) => {
    expect((await run(ip, socketAddress)).next).not.toHaveBeenCalled();
  });

  it('checks the three bans', async () => {
    await run({ address: '10.0.0.2', country: 'FR' }, '10.0.0.3');

    expect(vi.mocked(isIpBanned).mock.calls).toStrictEqual([['10.0.0.2'], ['10.0.0.3']]);
    expect(vi.mocked(isCountryBanned)).toHaveBeenCalledWith('FR');
  });
});
