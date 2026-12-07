import { render } from '@react-email/render';
import BPromise from 'bluebird';
import nodemailer from 'nodemailer';
import React from 'react';

import { EMAIL_ADDRESS, EMAIL_APP_PASSWORD, EMAIL_APP_USER } from '../../config/index.ts';
import rateLimiters from '../../infra/rateLimiters/index.ts';
import Conversation from '../../models/conversation/index.ts';
import NewContactSimple from '../../react-email/dist/NewContactSimple.js';
import { TooManyEmailsSendedAtTime } from '../../utils/errors/index.ts';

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

export async function sendEmail(subject, html = '', text = '') {
  async function internalSendEmail() {
    const mailOptions = {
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

export async function sendContactSimpleMail(user, email, name, body) {
  // Fetch conversations, and populate messages
  const conversations = await Conversation.find({ user: user._id }).populate('messages').sort({ createdAt: -1 }).exec();
  const rawConversations = conversations.map((conv) => ({
    ...conv.toObject(),
    user: undefined,
  }));
  const subject = `Webchat CV - Un nouveau message de ${name}`;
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

export async function testMail() {
  await sendEmail('test_email-resume_assistant', '', 'Test email from resume-assistant');
}
