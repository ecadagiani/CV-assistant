/** The guards of the route, called over HTTP. What it opens and answers: test/integration/startRoute.test.ts. */
import express from 'express';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useRouter } from '../../../test/helpers/httpServer.ts';
import { isCountryBanned, isIpBanned } from '../../controllers/banController.ts';
import { findConversation, openConversation } from '../../controllers/conversationController.ts';
import { getIpData } from '../../controllers/ipController.ts';
import { rateLimiters } from '../../infra/rateLimiters.ts';
import { startRoute } from './index.ts';

vi.mock('../../controllers/conversationController.ts', () => ({
  findConversation: vi.fn(),
  openConversation: vi.fn(),
}));
vi.mock('../../controllers/banController.ts', () => ({ isCountryBanned: vi.fn(), isIpBanned: vi.fn() }));
vi.mock('../../controllers/ipController.ts', () => ({ getIpData: vi.fn() }));

const router = express.Router();
router.post('/start', startRoute);
const request = useRouter(router);
const POST = { headers: { 'Content-Type': 'application/json' }, method: 'POST' };

const conversation = { _id: 'conversation-1', ip: { country: 'ZZ' }, messages: [] };
const visitor = { conversation, user: { _id: 'user-1', conversations: [conversation] } } as never;

beforeEach(() => {
  vi.spyOn(rateLimiters.startPerIp, 'request').mockResolvedValue({ isAllowed: true });
  vi.mocked(findConversation).mockResolvedValue({});
  vi.mocked(openConversation).mockResolvedValue(visitor);
});

describe('startRoute', () => {
  it.each([
    ['is missing', '{}'],
    ['is not one of the site', '{"language":"zz"}'],
    ['is not a string', '{"language":{}}'],
  ])('should answer 400 when the language %s', async (_case, body) => {
    const response = await request('/start', { ...POST, body });

    expect(response.status).toBe(400);
  });

  it.each([
    ['is not one of the site', '{"language":"zz"}'],
    ['is not a string', '{"language":{}}'],
  ])('should create nothing when the language %s', async (_case, body) => {
    await request('/start', { ...POST, body });

    expect(openConversation).not.toHaveBeenCalled();
  });

  it('should answer 400 when the body is not an object', async () => {
    const response = await request('/start', { ...POST, body: '["fr"]' });

    expect(response.status).toBe(400);
  });

  it('should answer 403 when nobody can tell whether the IP is banned', async () => {
    vi.mocked(isIpBanned).mockRejectedValue(new Error('Mongo down'));

    const response = await request('/start', { ...POST, body: '{"language":"fr"}' });

    expect(response.status).toBe(403);
  });

  it('should check the country that the conversation comes from when the visitor comes back', async () => {
    vi.mocked(findConversation).mockResolvedValue(visitor);

    await request('/start', { ...POST, body: '{"language":"fr"}' });

    expect(isCountryBanned).toHaveBeenCalledExactlyOnceWith('ZZ');
  });

  it('should not locate the visitor again when they come back', async () => {
    vi.mocked(findConversation).mockResolvedValue(visitor);

    await request('/start', { ...POST, body: '{"language":"fr"}' });

    expect(getIpData).not.toHaveBeenCalled();
  });

  it('should open a conversation when the visitor cannot be located', async () => {
    vi.mocked(getIpData).mockRejectedValue(new Error('Invalid IP address'));

    const response = await request('/start', { ...POST, body: '{"language":"fr"}' });

    expect(response.status).toBe(200);
  });

  it('should leave out the former conversations when the visitor does not ask for them', async () => {
    const former = {
      _id: 'conversation-0',
      messages: [{ _id: 'message-0', createdAt: new Date('2026-01-01'), responses: [] }],
    };
    const user = { _id: 'user-1', conversations: [former, conversation] };
    vi.mocked(openConversation).mockResolvedValue({ conversation, user } as never);

    const response = await request('/start', { ...POST, body: '{"language":"fr"}' });

    expect(await response.json()).toMatchObject({ responses: [] });
  });

  it('should answer 500 without the reason when the conversation cannot be opened', async () => {
    vi.mocked(openConversation).mockRejectedValue(new Error('Mongo down'));

    const response = await request('/start', { ...POST, body: '{"language":"fr"}' });

    expect(response.status).toBe(500);
    expect(await response.json()).toBe('Internal Server Error');
  });
});
