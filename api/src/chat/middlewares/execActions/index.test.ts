/** execActions sends the email of the contact form, once checkUserMessage accepted the address. */
import { describe, expect, it, vi } from 'vitest';

import { fakeConversation, fakeMessage, runMiddleware } from '../../../../test/helpers/chatFakes.ts';
import { ERROR_CODES, USER_MESSAGE_TYPE } from '../../../constants.ts';
import { sendContactSimpleMail } from '../../../controllers/emailController/index.ts';
import { TooManyEmailsSendedAtTime } from '../../../utils/errors/index.ts';
import execActionsMiddleware from './index.ts';

vi.mock(import('../../../controllers/emailController/index.ts'), () => ({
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
