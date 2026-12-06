import { verifyEmail } from '@devmehq/email-validator-js';
/** The contact form: checkUserMessage validates the address, execActions sends the email. */
import { describe, expect, it, vi } from 'vitest';

import { fakeConversation, fakeMessage, runMiddleware } from '../../test/helpers/chatFakes.ts';
import { ERROR_CODES, USER_MESSAGE_TYPE } from '../constants.js';
import { sendContactSimpleMail } from '../controllers/emailController.js';
import { TooManyEmailsSendedAtTime } from '../errors.js';
import checkUserMessageMiddleware from './checkUserMessage.js';
import execActionsMiddleware from './execActions.js';

vi.mock(import('@devmehq/email-validator-js'), async (importOriginal) => ({
  ...(await importOriginal()),
  verifyEmail: vi.fn(() => Promise.resolve({ validFormat: true, validMx: true, validSmtp: true })),
}));
vi.mock(import('../controllers/emailController.js'), () => ({
  sendContactSimpleMail: vi.fn(() => Promise.resolve()),
}));

const contact = { body: 'Hello', email: 'visitor@example.com', name: 'Visitor' };
let userCounter = 0;

function contactMessage(fields: Record<string, unknown> = {}) {
  return fakeMessage({ userMessage: { content: contact, type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND }, ...fields });
}

/** simpleContactPerUser is shared in memory, keyed by user id: each test takes a new user. */
function newConversation() {
  userCounter += 1;
  return fakeConversation({ user: { _id: `contact-user-${String(userCounter)}` } });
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

describe('execActions middleware', () => {
  it('sends the email of the form', async () => {
    const conversation = newConversation();

    await runMiddleware(execActionsMiddleware, contactMessage(), { conversation });

    expect(vi.mocked(sendContactSimpleMail)).toHaveBeenCalledWith(
      conversation.user,
      contact.email,
      contact.name,
      contact.body,
    );
  });

  it('sends nothing when the address was refused', async () => {
    const message = contactMessage({ error: { name: ERROR_CODES.INVALID_EMAIL_FORMAT_ERROR } });

    const { passed } = await runMiddleware(execActionsMiddleware, message, { conversation: newConversation() });

    expect(vi.mocked(sendContactSimpleMail)).not.toHaveBeenCalled();
    expect(passed).toBe(message);
  });

  it('refuses a second email of the same user within 30 seconds', async () => {
    const conversation = newConversation();
    await runMiddleware(execActionsMiddleware, contactMessage(), { conversation });
    const second = contactMessage();

    await runMiddleware(execActionsMiddleware, second, { conversation });

    expect(vi.mocked(sendContactSimpleMail)).toHaveBeenCalledOnce();
    expect(second.error).toMatchObject({ name: ERROR_CODES.TOO_MANY_SIMPLE_CONTACT_BY_USER });
  });

  it('saves a sending error on the message and does not count the attempt', async () => {
    const conversation = newConversation();
    vi.mocked(sendContactSimpleMail).mockRejectedValueOnce(new TooManyEmailsSendedAtTime());
    const failed = contactMessage();

    await runMiddleware(execActionsMiddleware, failed, { conversation });
    await runMiddleware(execActionsMiddleware, contactMessage(), { conversation });

    expect(failed.error).toMatchObject({ name: ERROR_CODES.TOO_MANY_EMAILS_SENDED_AT_TIME });
    expect(vi.mocked(sendContactSimpleMail)).toHaveBeenCalledTimes(2);
  });

  it('does nothing on the other messages', async () => {
    await runMiddleware(execActionsMiddleware, fakeMessage(), { conversation: newConversation() });

    expect(vi.mocked(sendContactSimpleMail)).not.toHaveBeenCalled();
  });
});
