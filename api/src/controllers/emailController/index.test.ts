/**
 * Emails sent to Eden (nodemailer mocked): the rate limit of 5 emails per second for the whole
 * API, retried once after a second, and the contact form email.
 */
import { Types } from 'mongoose';
import { RateLimiterRes } from 'rate-limiter-flexible';
import { describe, expect, it, vi } from 'vitest';

import { EMAIL_ADDRESS } from '../../config/index.ts';
import rateLimiters from '../../infra/rateLimiters/index.ts';
import { TooManyEmailsSendedAtTime } from '../../utils/errors/index.ts';
import { renderContactEmail } from './contactEmail.ts';
import { createTransporter, sendContactSimpleMail, sendEmail, testMail } from './index.ts';

const { createTransport, sendMail } = vi.hoisted(() => {
  const sendMailMock = vi.fn();
  return { createTransport: vi.fn(() => ({ sendMail: sendMailMock })), sendMail: sendMailMock };
});

vi.mock('nodemailer', () => ({ default: { createTransport } }));

const emailLimiter = rateLimiters.sendEmail;

function limitEmails(...results: ('free' | 'limited')[]) {
  const consume = vi.spyOn(emailLimiter, 'consume');
  for (const result of results) {
    if (result === 'limited') consume.mockRejectedValueOnce(new RateLimiterRes());
    else consume.mockResolvedValueOnce(new RateLimiterRes());
  }
  return consume;
}

describe('createTransporter', () => {
  it('sends through the Gmail SMTP server over TLS', async () => {
    await createTransporter();

    expect(createTransport).toHaveBeenCalledWith(
      expect.objectContaining({ host: 'smtp.gmail.com', port: 465, secure: true, service: 'Gmail' }),
    );
  });
});

describe('sendEmail', () => {
  it('sends the HTML body from and to the address of Eden', async () => {
    limitEmails('free');

    await sendEmail('Subject', '<p>html</p>', 'text');

    expect(sendMail).toHaveBeenCalledExactlyOnceWith({
      from: EMAIL_ADDRESS,
      html: '<p>html</p>',
      subject: 'Subject',
      to: EMAIL_ADDRESS,
    });
  });

  it('sends the text body when there is no HTML', async () => {
    limitEmails('free');

    await sendEmail('Subject', '', 'text');

    expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({ text: 'text' }));
    expect(sendMail.mock.calls[0]?.[0]).not.toHaveProperty('html');
  });

  it('waits a second and retries when the rate limit is reached', async () => {
    vi.useFakeTimers();
    try {
      const consume = limitEmails('limited', 'free');

      const sent = sendEmail('Subject', '', 'text');
      await vi.advanceTimersByTimeAsync(999);
      expect(sendMail).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      await sent;

      expect(consume).toHaveBeenCalledTimes(2);
      expect(sendMail).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });

  it('throws TooManyEmailsSendedAtTime when the retry is limited too', async () => {
    vi.useFakeTimers();
    try {
      limitEmails('limited', 'limited');

      const sent = sendEmail('Subject', '', 'text').catch((error: unknown) => error);
      await vi.advanceTimersByTimeAsync(1000);

      expect(await sent).toBeInstanceOf(TooManyEmailsSendedAtTime);
      expect(sendMail).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('throws an SMTP error at once, without retrying', async () => {
    const consume = limitEmails('free');
    sendMail.mockRejectedValueOnce(new Error('SMTP down'));

    await expect(sendEmail('Subject', '', 'text')).rejects.toThrow('SMTP down');
    expect(consume).toHaveBeenCalledOnce();
  });
});

describe('sendContactSimpleMail', () => {
  it('refuses a contact message without body, and sends nothing', async () => {
    await expect(
      sendContactSimpleMail({ _id: new Types.ObjectId() }, 'visitor@example.test', 'Visitor', undefined),
    ).rejects.toThrow('The contact message has no body');
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('sends the contact email of the visitor as HTML, with their name in the subject', async () => {
    limitEmails('free');
    const user = { _id: new Types.ObjectId() };

    await sendContactSimpleMail(user, 'visitor@example.test', "Sam O'Neil", 'Hello');

    expect(sendMail).toHaveBeenCalledExactlyOnceWith({
      from: EMAIL_ADDRESS,
      html: renderContactEmail({
        body: 'Hello',
        email: 'visitor@example.test',
        name: "Sam O'Neil",
        userId: user._id.toString(),
      }),
      subject: "Webchat CV - Un nouveau message de Sam O'Neil",
      to: EMAIL_ADDRESS,
    });
  });
});

describe('testMail', () => {
  it('sends a text email', async () => {
    limitEmails('free');

    await testMail();

    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({ subject: 'test_email-resume_assistant', text: 'Test email from resume-assistant' }),
    );
  });
});
