import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { rateLimiters } from '../../infra/rateLimiters.ts';
import { TooManyEmailsError } from './errors.ts';
import { sendContactEmail, sendTestEmail } from './index.ts';

const { sendMail } = vi.hoisted(() => ({ sendMail: vi.fn() }));
vi.mock('nodemailer', () => ({ default: { createTransport: () => ({ sendMail }) } }));
vi.mock('../../config.ts', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  EMAIL_ADDRESS: 'owner@example.test',
}));

const REFUSAL = { isAllowed: false, isFirstRefusal: true, retryAfterMs: 1000 } as const;

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(rateLimiters.email, 'request').mockResolvedValue({ isAllowed: true });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('sendContactEmail', () => {
  it('should send the message to the owner when a visitor contacts them', async () => {
    await sendContactEmail({
      body: 'Hello from the contact form',
      email: 'sam@example.test',
      name: "Sam O'Neil",
      userId: '64b000000000000000000001',
    });

    expect(sendMail).toHaveBeenCalledExactlyOnceWith({
      from: 'owner@example.test',
      html: expect.stringContaining('Hello from the contact form') as string,
      subject: "Webchat CV - Un nouveau message de Sam O'Neil",
      to: 'owner@example.test',
    });
  });
});

describe('sendTestEmail', () => {
  it('should send the owner a plain text', async () => {
    await sendTestEmail();

    expect(sendMail).toHaveBeenCalledExactlyOnceWith({
      from: 'owner@example.test',
      subject: 'test_email-resume_assistant',
      text: 'Test email from resume-assistant',
      to: 'owner@example.test',
    });
  });

  it('should wait before it tries again when too many emails have just been sent', async () => {
    vi.spyOn(rateLimiters.email, 'request').mockResolvedValueOnce(REFUSAL);

    void sendTestEmail();
    await vi.advanceTimersByTimeAsync(999);

    expect(sendMail).not.toHaveBeenCalled();
  });

  it('should send the email after a second when there is room again', async () => {
    vi.spyOn(rateLimiters.email, 'request').mockResolvedValueOnce(REFUSAL);

    void sendTestEmail();
    await vi.advanceTimersByTimeAsync(1000);

    expect(sendMail).toHaveBeenCalledOnce();
  });

  it('should fail with TooManyEmailsError when there is still no room after a second', async () => {
    vi.spyOn(rateLimiters.email, 'request').mockResolvedValue(REFUSAL);

    const error = sendTestEmail().catch((reason: unknown) => reason);
    await vi.advanceTimersByTimeAsync(1000);

    expect(await error).toBeInstanceOf(TooManyEmailsError);
  });

  it('should fail with the error of the mail server when it refuses the email', async () => {
    sendMail.mockRejectedValue(new Error('SMTP down'));

    await expect(sendTestEmail()).rejects.toThrow('SMTP down');
  });
});
