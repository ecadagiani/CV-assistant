/** checkUserMessage validates the address of the contact form before execActions sends it. */
import { describe, expect, it, vi } from 'vitest';

import { fakeMessage, runMiddleware } from '../../../../test/helpers/chatFakes.ts';
import { ERROR_CODES, USER_MESSAGE_TYPE } from '../../../constants.ts';
import checkUserMessageMiddleware from './index.ts';

const { resolveMx } = vi.hoisted(() => ({
  resolveMx: vi.fn(() => Promise.resolve([{ exchange: 'mail.example.com', priority: 10 }])),
}));
// the Resolver class, as the middleware builds it: only its MX lookup
vi.mock('node:dns/promises', () => ({
  Resolver: class {
    resolveMx = resolveMx;
  },
}));

const contact = { body: 'Hello', email: 'visitor@example.com', name: 'Visitor' };

function contactMessage(email = contact.email) {
  return fakeMessage({
    userMessage: { content: { ...contact, email }, type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND },
  });
}

describe('checkUserMessage middleware', () => {
  it('accepts an address whose domain declares a mail server', async () => {
    const message = contactMessage();

    const { passed } = await runMiddleware(checkUserMessageMiddleware, message);

    expect(resolveMx).toHaveBeenCalledWith('example.com');
    expect(passed).toBe(message);
    expect(message.error).toBeUndefined();
  });

  it('accepts an address whose apostrophe validateUserMessage has escaped', async () => {
    const message = contactMessage('o&#39;brien@example.com');

    await runMiddleware(checkUserMessageMiddleware, message);

    expect(resolveMx).toHaveBeenCalledWith('example.com');
    expect(message.error).toBeUndefined();
  });

  it.each(['', 'not-an-email', 'visitor@', '@example.com', 'visitor@example', 'a b@example.com'])(
    'saves a format error for %o without a DNS query, and goes on',
    async (email) => {
      const message = contactMessage(email);

      const { passed } = await runMiddleware(checkUserMessageMiddleware, message);

      expect(message.error).toMatchObject({ name: ERROR_CODES.INVALID_EMAIL_FORMAT_ERROR });
      expect(message.save).toHaveBeenCalled();
      expect(resolveMx).not.toHaveBeenCalled();
      expect(passed).toBe(message);
    },
  );

  it.each([[[]], [[{ exchange: '', priority: 0 }]]])(
    'saves an address error when the domain answers the MX records %j',
    async (records) => {
      resolveMx.mockResolvedValueOnce(records);
      const message = contactMessage();

      await runMiddleware(checkUserMessageMiddleware, message);

      expect(message.error).toMatchObject({ name: ERROR_CODES.INVALID_EMAIL_ADDRESS_ERROR });
    },
  );

  it('saves an address error when the domain declares no mail server, and goes on', async () => {
    resolveMx.mockResolvedValueOnce([]);
    const message = contactMessage();

    const { passed } = await runMiddleware(checkUserMessageMiddleware, message);

    expect(message.error).toMatchObject({ name: ERROR_CODES.INVALID_EMAIL_ADDRESS_ERROR });
    expect(message.save).toHaveBeenCalled();
    expect(passed).toBe(message);
  });

  it('saves an address error when the DNS query fails', async () => {
    resolveMx.mockRejectedValueOnce(Object.assign(new Error('queryMx ENOTFOUND'), { code: 'ENOTFOUND' }));
    const message = contactMessage();

    await runMiddleware(checkUserMessageMiddleware, message);

    expect(message.error).toMatchObject({ name: ERROR_CODES.INVALID_EMAIL_ADDRESS_ERROR });
  });

  it('checks nothing on the other messages', async () => {
    await runMiddleware(checkUserMessageMiddleware, fakeMessage());

    expect(resolveMx).not.toHaveBeenCalled();
  });
});
