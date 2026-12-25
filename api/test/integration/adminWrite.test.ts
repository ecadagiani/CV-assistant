/**
 * What the admin creates and edits: the bans and the LLM limiters, and the rules that every collection shares. The other
 * collections write more than MongoDB: they have the adminWrite*.test.ts files.
 */
import type { AdminWriteError } from '@cv-assistant/contract/admin.ts';

import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';

import { BanModel } from '../../src/models/ban.ts';
import { LlmLimiterModel } from '../../src/models/llmLimiter.ts';
import { useAdminApi } from './helpers/adminClient.ts';
import { useTestDatabase } from './helpers/database.ts';

useTestDatabase();
const admin = useAdminApi();

const UNKNOWN_ID = '64b000000000000000000001';

describe('a ban', () => {
  it.each([
    ['has a field outside the schema', { extra: 1, reason: 'r', type: 'IP', value: 'v' }, 'extra'],
    ['has a value outside the enumeration', { reason: 'r', type: 'MAC', value: 'v' }, 'type'],
    ['lacks a field', { type: 'IP', value: 'v' }, 'reason'],
  ])('should be refused, with the name of the field, when it %s', async (_problem, ban, field) => {
    const { body, status } = await admin.json<AdminWriteError>('/bans', { body: ban, method: 'POST' });

    expect(status).toBe(400);
    expect(Object.keys(body.fields ?? {})).toStrictEqual([field]);
  });

  it('should be refused when the same one exists', async () => {
    const ban = { reason: 'spam', type: 'IP', value: '198.51.100.7' };
    await admin.call('/bans', { body: ban, method: 'POST' });

    const { body, status } = await admin.json<AdminWriteError>('/bans', { body: ban, method: 'POST' });

    expect(status).toBe(400);
    expect(body).toStrictEqual({ error: 'Duplicate key', fields: { type: 'Already used', value: 'Already used' } });
  });

  it('should be refused when its pattern is not a regular expression, however it becomes one', async () => {
    const refusal = {
      body: { error: 'Validation failed', fields: { value: 'Invalid regular expression' } },
      status: 400,
    };
    const pattern = { reason: 'r', type: 'IP_REGEX', value: '^10\\.' };
    const ip = { reason: 'r', type: 'IP', value: '(' };
    const { body: storedPattern } = await admin.json<{ _id: string }>('/bans', { body: pattern, method: 'POST' });
    const { body: storedIp } = await admin.json<{ _id: string }>('/bans', { body: ip, method: 'POST' });

    const created = await admin.json('/bans', { body: { ...pattern, value: '(' }, method: 'POST' });
    const edited = await admin.json(`/bans/${storedPattern._id}`, { body: { value: '[' }, method: 'PATCH' });
    const retyped = await admin.json(`/bans/${storedIp._id}`, { body: { type: 'IP_REGEX' }, method: 'PATCH' });

    expect(created).toStrictEqual(refusal);
    expect(edited).toStrictEqual(refusal);
    expect(retyped).toStrictEqual(refusal);
    expect(await BanModel.findById(storedIp._id).lean()).toMatchObject({ type: 'IP', value: '(' });
  });
});

describe('an LLM limiter', () => {
  it('should take new counts, and nothing else', async () => {
    const limiter = await LlmLimiterModel.create({
      ipAddress: '::1',
      largeModelLimit: 5,
      slimModelLimit: 20,
      user: new Types.ObjectId(),
    });
    const path = `/llm-limiters/${String(limiter._id)}`;

    const anotherUser = await admin.call(path, { body: { user: null }, method: 'PATCH' });
    const anotherCount = await admin.call(path, { body: { largeModelCount: 4 }, method: 'PATCH' });

    expect(anotherUser.status).toBe(400);
    expect(anotherCount.status).toBe(200);
    expect(await LlmLimiterModel.findById(limiter._id).lean()).toMatchObject({ largeModelCount: 4 });
  });
});

describe('a write', () => {
  it.each([
    ['POST', '/users'],
    ['POST', '/semantic-caches'],
    ['PATCH', `/messages/${UNKNOWN_ID}`],
    ['PATCH', `/conversations/${UNKNOWN_ID}`],
  ] as const)('should answer 404 when the collection does not allow it: %s %s', async (method, path) => {
    const { status } = await admin.call(path, { body: {}, method });

    expect(status).toBe(404);
  });

  it('should answer 400 when the id is not one', async () => {
    const { status } = await admin.call('/bans/123', { body: {}, method: 'PATCH' });

    expect(status).toBe(400);
  });
});
