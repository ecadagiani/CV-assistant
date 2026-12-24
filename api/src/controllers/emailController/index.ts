import nodemailer from 'nodemailer';

import type { ContactMessage } from './contactEmail.ts';

import { EMAIL_ADDRESS, EMAIL_APP_PASSWORD, EMAIL_APP_USER } from '../../config.ts';
import { rateLimiters } from '../../infra/rateLimiters.ts';
import { delay } from '../../utils/promise.ts';
import { renderContactEmail } from './contactEmail.ts';
import { TooManyEmailsError } from './errors.ts';

const transporter = nodemailer.createTransport({
  auth: { pass: EMAIL_APP_PASSWORD, user: EMAIL_APP_USER },
  host: 'smtp.gmail.com',
  port: 465,
  secure: true,
  service: 'Gmail',
});

/** Emails a message of the contact form to the owner of the site. */
export async function sendContactEmail(contact: ContactMessage): Promise<void> {
  await sendToOwner({
    html: renderContactEmail(contact),
    subject: `Webchat CV - Un nouveau message de ${contact.name}`,
  });
}

export async function sendTestEmail(): Promise<void> {
  await sendToOwner({ subject: 'test_email-resume_assistant', text: 'Test email from resume-assistant' });
}

/** @throws {TooManyEmailsError} When the API still sends too many emails after a second. */
async function sendToOwner(email: { html?: string; subject: string; text?: string }): Promise<void> {
  if (!(await isEmailAllowed())) {
    await delay(1000);
    if (!(await isEmailAllowed())) throw new TooManyEmailsError();
  }
  await transporter.sendMail({ ...email, from: EMAIL_ADDRESS, to: EMAIL_ADDRESS });
}

/** One limit for the whole API: every email shares its key. */
async function isEmailAllowed(): Promise<boolean> {
  const { isAllowed } = await rateLimiters.email.request('api');
  return isAllowed;
}
