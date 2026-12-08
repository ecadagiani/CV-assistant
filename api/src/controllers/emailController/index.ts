import type { Types } from 'mongoose';
import type Mail from 'nodemailer/lib/mailer/index.js';

import { render } from '@react-email/render';
import BPromise from 'bluebird';
import nodemailer from 'nodemailer';
import React from 'react';

import { EMAIL_ADDRESS, EMAIL_APP_PASSWORD, EMAIL_APP_USER } from '../../config/index.ts';
import rateLimiters from '../../infra/rateLimiters/index.ts';
import Conversation from '../../models/conversation/index.ts';
import NewContactSimple from '../../react-email/dist/NewContactSimple.js';
import { TooManyEmailsSendedAtTime } from '../../utils/errors/index.ts';

// eslint-disable-next-line @typescript-eslint/require-await -- async as before: its callers await it
export async function createTransporter() {
  const transporter = nodemailer.createTransport({
    auth: {
      pass: EMAIL_APP_PASSWORD,
      user: EMAIL_APP_USER,
    },
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    service: 'Gmail',
  });
  return transporter;
}

/**
 * Sends an email to the owner of the CV, as HTML when given, as text otherwise.
 * @throws {TooManyEmailsSendedAtTime} When the rate limit is still reached after one second.
 */
export async function sendEmail(subject: string, html = '', text = ''): Promise<void> {
  async function internalSendEmail(): Promise<void> {
    const mailOptions: Mail.Options = {
      from: EMAIL_ADDRESS,
      subject,
      to: EMAIL_ADDRESS,
    };
    if (html) {
      mailOptions.html = html;
    } else if (text) {
      mailOptions.text = text;
    }

    const transporter = await createTransporter();
    await transporter.sendMail(mailOptions);
  }

  // rate limit, of X sendEmail at second.
  try {
    await rateLimiters.sendEmail.consume();
    await internalSendEmail();
  } catch (error1) {
    if (error1 instanceof Error) throw error1;

    // Can't consume, wait 1s and retry
    await BPromise.delay(1000);
    try {
      await rateLimiters.sendEmail.consume(); // throw error if can't consume
      await internalSendEmail();
    } catch (error2) {
      if (error2 instanceof Error) throw error2;
      throw new TooManyEmailsSendedAtTime();
    }
  }
}

/** Sends the message of the contact form, with every conversation of the visitor. */
export async function sendContactSimpleMail(
  user: { _id: Types.ObjectId },
  email: string | undefined,
  name: string | undefined,
  body: string | undefined,
): Promise<void> {
  if (body === undefined) throw new TypeError('The contact message has no body');
  // Fetch conversations, and populate messages
  const conversations = await Conversation.find({ user: user._id }).populate('messages').sort({ createdAt: -1 }).exec();
  const rawConversations = conversations.map((conv) => ({
    ...conv.toObject(),
    user: undefined,
  }));
  const subject = `Webchat CV - Un nouveau message de ${String(name)}`;
  const emailHtml = render(
    React.createElement(
      NewContactSimple,
      {
        body,
        email,
        messages: rawConversations,
        name,
        userId: user._id.toString(),
      },
      null,
    ),
  );

  await sendEmail(subject, emailHtml);
}

export async function testMail(): Promise<void> {
  await sendEmail('test_email-resume_assistant', '', 'Test email from resume-assistant');
}
