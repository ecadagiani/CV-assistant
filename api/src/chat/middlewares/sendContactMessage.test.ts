import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeContext, fakeMessage, textMessage } from '../../../test/helpers/chatFakes.ts';
import { checkEmailAddress } from '../../controllers/emailController/address.ts';
import { sendContactEmail } from '../../controllers/emailController/index.ts';
import { rateLimiters } from '../../infra/rateLimiters.ts';
import { sendContactMessage } from './sendContactMessage.ts';

vi.mock('../../controllers/emailController/address.ts', () => ({ checkEmailAddress: vi.fn(() => Promise.resolve()) }));
vi.mock('../../controllers/emailController/index.ts', () => ({ sendContactEmail: vi.fn(() => Promise.resolve()) }));

const FORM = { body: 'Hello', email: 'sam@example.test', name: 'Sam' };

beforeEach(async () => {
  await rateLimiters.contactPerUser.forget('0000000000000000000000a1'); // the user of every test
});

describe('sendContactMessage', () => {
  it('should email the form with the secret of the visitor, for the link to their chat', async () => {
    const message = fakeMessage({ userMessage: { content: FORM, type: 'CONTACT_SIMPLE_SEND' } });

    await sendContactMessage(fakeContext({ message }), vi.fn());

    expect(sendContactEmail).toHaveBeenCalledExactlyOnceWith({
      body: 'Hello',
      email: 'sam@example.test',
      name: 'Sam',
      userSecret: 'secret-1',
    });
    expect(message.error).toBeUndefined();
  });

  it('should email nothing when the address is refused', async () => {
    vi.mocked(checkEmailAddress).mockRejectedValue(new Error('refused address'));
    const message = fakeMessage({ userMessage: { content: FORM, type: 'CONTACT_SIMPLE_SEND' } });

    await sendContactMessage(fakeContext({ message }), vi.fn());

    expect(sendContactEmail).not.toHaveBeenCalled();
  });

  it('should email nothing when the visitor has just sent another message', async () => {
    const firstMessage = fakeMessage({ userMessage: { content: FORM, type: 'CONTACT_SIMPLE_SEND' } });
    const message = fakeMessage({ userMessage: { content: FORM, type: 'CONTACT_SIMPLE_SEND' } });

    await sendContactMessage(fakeContext({ message: firstMessage }), vi.fn());
    await sendContactMessage(fakeContext({ message }), vi.fn());

    expect(sendContactEmail).toHaveBeenCalledOnce(); // for the first message
    expect(message.error).toMatchObject({ name: 'TooManyContactsError' });
  });

  it('should store the failure, then go on to the answer', async () => {
    vi.mocked(sendContactEmail).mockRejectedValue(new Error('SMTP down'));
    const message = fakeMessage({ userMessage: { content: FORM, type: 'CONTACT_SIMPLE_SEND' } });
    const next = vi.fn();

    await sendContactMessage(fakeContext({ message }), next);

    expect(message.error).toMatchObject({ message: 'SMTP down', name: 'Error' });
    expect(message.save).toHaveBeenCalledOnce();
    expect(next).toHaveBeenCalledOnce();
  });

  it('should let the visitor try again at once when the email was not sent', async () => {
    vi.mocked(sendContactEmail).mockRejectedValueOnce(new Error('SMTP down'));
    const message = fakeMessage({ userMessage: { content: FORM, type: 'CONTACT_SIMPLE_SEND' } });

    await sendContactMessage(fakeContext({ message }), vi.fn());
    await sendContactMessage(fakeContext({ message }), vi.fn());

    expect(sendContactEmail).toHaveBeenCalledTimes(2);
  });

  it('should only go on to the next step when the message is not the contact form', async () => {
    const next = vi.fn();

    await sendContactMessage(fakeContext({ message: textMessage('hello') }), next);

    expect(sendContactEmail).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledOnce();
  });
});
