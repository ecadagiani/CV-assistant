/** checkUserMessage validates the address of the contact form before execActions sends it. */
import { verifyEmail } from '@devmehq/email-validator-js';
import { describe, expect, it, vi } from 'vitest';

import { fakeMessage, runMiddleware } from '../../../../test/helpers/chatFakes.ts';
import { ERROR_CODES, USER_MESSAGE_TYPE } from '../../../constants.ts';
import checkUserMessageMiddleware from './index.ts';

vi.mock(import('@devmehq/email-validator-js'), async (importOriginal) => ({
  ...(await importOriginal()),
  verifyEmail: vi.fn(() => Promise.resolve({ validFormat: true, validMx: true, validSmtp: true })),
}));

const contact = { body: 'Hello', email: 'visitor@example.com', name: 'Visitor' };

function contactMessage() {
  return fakeMessage({ userMessage: { content: contact, type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND } });
}

describe('checkUserMessage middleware', () => {
  it('checks the format, the mail server and the mailbox of the address, within 500 ms', async () => {
    const message = contactMessage();

    const { passed } = await runMiddleware(checkUserMessageMiddleware, message);

    expect(vi.mocked(verifyEmail)).toHaveBeenCalledWith({
      emailAddress: contact.email,
      timeout: 500,
      verifyMx: true,
      verifySmtp: true,
    });
    expect(passed).toBe(message);
    expect(message.error).toBeUndefined();
  });

  it.each([
    [{ validFormat: false, validMx: null, validSmtp: null }, ERROR_CODES.INVALID_EMAIL_FORMAT_ERROR],
    [{ validFormat: true, validMx: false, validSmtp: null }, ERROR_CODES.INVALID_EMAIL_ADDRESS_ERROR],
    [{ validFormat: true, validMx: true, validSmtp: false }, ERROR_CODES.INVALID_EMAIL_ADDRESS_ERROR],
  ])('saves the error %o on the message and goes on', async (result, errorName) => {
    vi.mocked(verifyEmail).mockResolvedValueOnce(result);
    const message = contactMessage();

    const { passed } = await runMiddleware(checkUserMessageMiddleware, message);

    expect(message.error).toMatchObject({ name: errorName });
    expect(message.save).toHaveBeenCalled();
    expect(passed).toBe(message);
  });

  it('accepts an address whose mailbox could not be checked (null)', async () => {
    vi.mocked(verifyEmail).mockResolvedValueOnce({ validFormat: true, validMx: true, validSmtp: null });
    const message = contactMessage();

    await runMiddleware(checkUserMessageMiddleware, message);

    expect(message.error).toBeUndefined();
  });

  it('checks nothing on the other messages', async () => {
    await runMiddleware(checkUserMessageMiddleware, fakeMessage());

    expect(vi.mocked(verifyEmail)).not.toHaveBeenCalled();
  });
});
