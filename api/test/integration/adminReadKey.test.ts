/** The reads of a script, which sends the read key of vitest.config.ts in place of a session. */
import { describe, expect, it } from 'vitest';

import { ConversationModel } from '../../src/models/conversation.ts';
import { UserModel } from '../../src/models/user.ts';
import { useAdminApi } from './helpers/adminClient.ts';
import { useTestDatabase } from './helpers/database.ts';

useTestDatabase();
const admin = useAdminApi();

const WITH_READ_KEY = {
  cookie: null,
  headers: { authorization: 'Bearer test-read-key-of-32-characters-or-more' },
};
const ID = '64b000000000000000000001';

describe('a request with the read key', () => {
  it('should list the documents, without a session', async () => {
    const conversation = await ConversationModel.create({ language: 'fr' });

    const { body, status } = await admin.json<{ items: { _id: string }[] }>('/conversations', WITH_READ_KEY);

    expect(status).toBe(200);
    expect(body.items.map(({ _id }) => _id)).toStrictEqual([String(conversation._id)]);
  });

  it('should show a conversation with the IP address of the visitor', async () => {
    const conversation = await ConversationModel.create({ ip: { address: '192.0.2.10' } });

    const { body } = await admin.json<{ ip: unknown }>(`/conversations/${String(conversation._id)}`, WITH_READ_KEY);

    expect(body.ip).toStrictEqual({ address: '192.0.2.10' });
  });

  it.each(['/meta', '/stats', '/settings', '/users', '/messages'])('should be accepted by GET %s', async (path) => {
    const { status } = await admin.call(path, WITH_READ_KEY);

    expect(status).toBe(200);
  });

  it('should show a user without their secret, which would let the script write in their chat', async () => {
    const user = await UserModel.create({ secret: 'secret-1' });

    const { body } = await admin.json<object>(`/users/${String(user._id)}`, WITH_READ_KEY);

    expect(body).toHaveProperty('_id', String(user._id));
    expect(body).not.toHaveProperty('secret');
  });

  it.each([
    ['POST', '/bans'],
    ['PATCH', `/bans/${ID}`],
    ['DELETE', `/bans/${ID}`],
    ['POST', '/bans/bulk-delete'],
    ['POST', '/knowledges/reindex'],
    ['POST', '/semantic-caches/re-embed'],
    ['DELETE', '/session'],
  ] as const)('should be refused by every write: %s %s', async (method, path) => {
    const response = await admin.json(path, { ...WITH_READ_KEY, body: {}, method });

    expect(response).toStrictEqual({ body: { error: 'Not logged in' }, status: 401 });
  });
});

describe('a request with another Authorization header', () => {
  it.each([
    'Bearer wrong',
    'Bearer',
    'test-read-key-of-32-characters-or-more',
    'Basic test-read-key-of-32-characters-or-more',
  ])('should be refused when the header is "%s"', async (authorization) => {
    const { status } = await admin.call('/conversations', { cookie: null, headers: { authorization } });

    expect(status).toBe(401);
  });

  it('should be refused when it holds the credentials of the admin', async () => {
    const authorization = `Basic ${Buffer.from('test-admin:test-admin-password').toString('base64')}`;

    const { status } = await admin.call('/conversations', { cookie: null, headers: { authorization } });

    expect(status).toBe(401);
  });
});
