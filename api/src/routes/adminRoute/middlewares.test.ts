/** The middlewares, called over HTTP on two routes of the test: one that answers, one that throws. */
import express from 'express';
import { describe, expect, it } from 'vitest';

import { useRouter } from '../../../test/helpers/httpServer.ts';
import { logError } from '../../utils/logger.ts';
import { handleAdminError, isSameHost, readSessionToken, refuseCrossOriginWrites } from './middlewares.ts';

const router = express.Router();
router.use(refuseCrossOriginWrites);
router.all('/answer', (_req, res) => {
  res.status(204).end();
});
router.get('/throw', () => Promise.reject(new Error('Mongo down')));
// eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- a rejection that is not an Error
router.get('/throw-value', () => Promise.reject('not an error'));
router.use(handleAdminError);
const request = useRouter(router);

describe('readSessionToken', () => {
  it.each([
    ['admin_session=abc', 'abc'],
    ['theme=dark; admin_session=abc; lang=fr', 'abc'],
    ['theme=dark;admin_session=abc', 'abc'],
    ['not_admin_session=abc', undefined],
    ['admin_session', undefined],
    ['', undefined],
    [undefined, undefined],
  ])('should read the cookies %j as the token %j', (cookies, token) => {
    expect(readSessionToken(cookies)).toBe(token);
  });
});

describe('isSameHost', () => {
  it.each([
    ['https://cv.test', 'cv.test'],
    ['https://cv.test', 'CV.test'],
    ['http://localhost:3002', 'localhost:3002'],
  ])('should be true when the origin is %s and the host is %s', (origin, host) => {
    expect(isSameHost(origin, host)).toBe(true);
  });

  it.each([
    ['https://attacker.example', 'cv.test'],
    ['http://localhost:3002', 'localhost:3000'],
    ['null', 'cv.test'],
    ['https://cv.test', undefined],
  ])('should be false when the origin is %s and the host is %s', (origin, host) => {
    expect(isSameHost(origin, host)).toBe(false);
  });
});

describe('refuseCrossOriginWrites', () => {
  it.each(['POST', 'PATCH', 'PUT', 'DELETE'])('should refuse a %s when it comes from another site', async (method) => {
    const response = await request('/answer', { headers: { origin: 'https://attacker.example' }, method });

    expect(response.status).toBe(403);
  });

  it.each(['GET', 'HEAD'])('should let a %s through when it comes from another site', async (method) => {
    const response = await request('/answer', { headers: { origin: 'https://attacker.example' }, method });

    expect(response.status).toBe(204);
  });

  it('should let a write through when it has no origin', async () => {
    const response = await request('/answer', { method: 'POST' });

    expect(response.status).toBe(204);
  });

  it('should log the origin when it refuses a write', async () => {
    await request('/answer', { headers: { origin: 'https://attacker.example' }, method: 'POST' });

    expect(logError).toHaveBeenCalledWith(
      {},
      expect.stringMatching(
        /^Admin request refused: Origin https:\/\/attacker\.example for Host 127\.0\.0\.1:\d+, from IP 127\.0\.0\.1$/,
      ),
    );
  });
});

describe('handleAdminError', () => {
  it.each([
    ['/throw', 'Mongo down'],
    ['/throw-value', 'Internal error'],
  ])('should answer 500 when %s fails, with the error "%s"', async (path, error) => {
    const response = await request(path);

    expect({ body: await response.json(), status: response.status }).toStrictEqual({ body: { error }, status: 500 });
  });

  it('should log the route when it throws', async () => {
    await request('/throw');

    expect(logError).toHaveBeenCalledWith(
      { withStdOut: true },
      'Admin route error: GET /throw',
      new Error('Mongo down'),
    );
  });
});
