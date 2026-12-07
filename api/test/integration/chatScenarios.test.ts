/**
 * Conversations beyond the reference one of chat.test.ts: returning visitors, language changes,
 * static intents and the contact form, over a real socket.
 */
import { verifyEmail } from '@devmehq/email-validator-js';
import mongoose from 'mongoose';
import { describe, expect, it, vi } from 'vitest';

import { INTENTS } from '#resources/constants/intents.js';
import { PAYLOADS } from '#resources/constants/payloads.js';
import { RESPONSE_ID } from '#resources/constants/responseId.js';

import type { ServerResponses } from '../../src/contract/payloads.ts';
import type { Visitor } from '../helpers/chatClient.ts';

import { INPUT_TYPE, USER_MESSAGE_TYPE } from '../../src/constants.ts';
import { sendContactSimpleMail } from '../../src/controllers/emailController/index.js';
import { detectLanguageGT, DFdetectIntent } from '../../src/controllers/nluController/index.js';
import Conversation from '../../src/models/conversation/index.ts';
import Message from '../../src/models/message/index.ts';
import {
  ask,
  connectSocket,
  connectVisitor,
  contentOf,
  EVENT_TIMEOUT_MS,
  eventsDuring,
  nextEvent,
  scriptFallbackIntent,
  scriptIntent,
  useChatServer,
} from '../helpers/chatClient.ts';
import { useTestDatabase } from '../helpers/database.ts';
import { HOUR } from '../helpers/time.ts';

useTestDatabase();
useChatServer();

function init(visitor: Visitor, args: Record<string, unknown> = {}): Promise<ServerResponses> {
  const answer = nextEvent(visitor.socket);
  visitor.socket.emit('send_init', { conversationId: visitor.conversationId, ...args });
  return answer;
}

describe('opening the chat', () => {
  it('sends nothing and saves nothing in incognito mode', async () => {
    const visitor = await connectVisitor();

    const received = eventsDuring(visitor.socket, 300);
    visitor.socket.emit('send_init', { conversationId: visitor.conversationId, incognitoMode: true });

    expect(await received).toStrictEqual([]);
    expect(await Message.countDocuments({ conversation: visitor.conversationId })).toBe(0);
  });

  it('sends no text but the previous buttons when the visitor reloads the page', async () => {
    const visitor = await connectVisitor();
    const welcome = await init(visitor);

    const reload = await init(visitor);

    expect(reload.responses).toStrictEqual([]);
    expect(reload.buttons).toStrictEqual(welcome.buttons);
    // the init chain sends its answer before it saves the message; the last _id is the last message,
    // even when two messages share their createdAt millisecond
    await expect
      .poll(
        async () => (await Message.findOne({ conversation: visitor.conversationId }).sort({ _id: -1 }))?.responseId,
        {
          timeout: EVENT_TIMEOUT_MS,
        },
      )
      .toBe(RESPONSE_ID.R_EMPTY);
  });

  it('welcomes back a visitor whose previous message is older than NO_SEE_DURATION (12 h)', async () => {
    const visitor = await connectVisitor();
    await init(visitor);
    await Message.collection.updateMany(
      { conversation: new mongoose.Types.ObjectId(visitor.conversationId) },
      { $set: { createdAt: new Date(Date.now() - 13 * HOUR) } },
    );
    // the conversation document of the socket holds the messages loaded at connection: reconnect
    visitor.socket.disconnect();
    const socket = await connectSocket(visitor.conversationId, visitor.userId);

    const welcomeBack = await init({ ...visitor, socket });

    expect(welcomeBack.responses.map(contentOf)).toContain('Welcome back!');
  });
});

describe('languages', () => {
  it('switches the conversation to French on the change language button', async () => {
    const visitor = await connectVisitor();

    const answer = await ask(visitor, { payload: PAYLOADS.CHANGE_LANGUAGE, text: 'Français' });

    expect(answer.language).toBe('fr');
    expect(answer.responses.map(contentOf)).toContain('Langue changée.');
    expect(await Conversation.findById(visitor.conversationId).lean()).toMatchObject({ language: 'fr' });
  });

  it('retries Dialogflow in French when an English conversation receives French text, and switches to French', async () => {
    const visitor = await connectVisitor();
    scriptFallbackIntent();
    scriptIntent('question.hobbies');

    const answer = await ask(visitor, { text: 'Quels sont les loisirs de Robin pendant le weekend ?' });

    expect(vi.mocked(DFdetectIntent).mock.calls.map((call) => call[1] as unknown)).toStrictEqual(['en', 'fr']);
    expect(answer.language).toBe('fr');
    expect(answer.responses.map(contentOf)).toStrictEqual(['Robin aime la randonnée fictive.']);
  });

  it('answers that the language is not supported when the text is in another language', async () => {
    const visitor = await connectVisitor();
    scriptFallbackIntent();
    scriptFallbackIntent();
    vi.mocked(detectLanguageGT).mockResolvedValueOnce('de');

    const answer = await ask(visitor, { text: 'Was macht Robin am Wochenende gerne?' });

    expect(answer.responses.map(contentOf)).toStrictEqual(['Sorry, I only speak English and French.']);
    expect(answer.language).toBe('en');
  });

  it('does not call Dialogflow for a static intent', async () => {
    const visitor = await connectVisitor();

    const answer = await ask(visitor, { text: 'ping' });

    expect(vi.mocked(DFdetectIntent)).not.toHaveBeenCalled();
    expect(answer.responses.map(contentOf)).toStrictEqual(['Test received.']);
  });
});

describe('company experience', () => {
  it('answers with the error response for a company unknown to the company entity', async () => {
    // characterization of a bug: companyExperience reads the title of the company without a check
    const visitor = await connectVisitor();
    scriptIntent(INTENTS.Q_COMPANY_EXPERIENCE, { parameters: { company: { stringValue: 'hooli' } } });

    const answer = await ask(visitor, { text: 'Did Robin work at Hooli?' });

    expect(answer.responses.map(contentOf)).toStrictEqual(['An error occurred.']);
    // the error middleware sends the response, then saves the message
    await expect
      .poll(
        async () =>
          (await Message.findOne({ conversation: visitor.conversationId, responseId: RESPONSE_ID.R_ERROR }).lean())
            ?.error,
        { timeout: EVENT_TIMEOUT_MS },
      )
      .toMatchObject({ name: 'TypeError' });
  });
});

describe('contact form', () => {
  const contact = { body: 'Hello Robin', email: 'visitor@example.com', name: 'Visitor' };

  it('opens the form on the contact button', async () => {
    const visitor = await connectVisitor({ ipAddress: '10.30.0.1' });

    const answer = await ask(visitor, { payload: PAYLOADS.CONTACT_SIMPLE, text: 'Contact' });

    expect(answer.input).toStrictEqual({ data: {}, type: INPUT_TYPE.CONTACT_SIMPLE });
    expect(answer.buttons).toStrictEqual([]);
  });

  it('sends the email once, then refuses a second message within 30 seconds', async () => {
    const visitor = await connectVisitor({ ipAddress: '10.30.0.2' });

    const sent = await ask(visitor, contact, USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND);
    const refused = await ask(visitor, contact, USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND);

    expect(sent.responses.map(contentOf)).toContain('Message sent.');
    expect(refused.responses.map(contentOf)).toContain('You already sent a message.');
    expect(vi.mocked(sendContactSimpleMail)).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ _id: new mongoose.Types.ObjectId(visitor.userId) }),
      contact.email,
      contact.name,
      contact.body,
    );
  });

  it('keeps the form open with the name and body when the email format is invalid', async () => {
    const visitor = await connectVisitor({ ipAddress: '10.30.0.3' });
    vi.mocked(verifyEmail).mockResolvedValueOnce({ validFormat: false, validMx: null, validSmtp: null });

    const answer = await ask(visitor, { ...contact, email: 'not-an-email' }, USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND);

    expect(answer.responses.map(contentOf)).toContain('This email format is invalid.');
    expect(answer.input).toStrictEqual({
      data: { body: contact.body, email: '', name: contact.name },
      type: INPUT_TYPE.CONTACT_SIMPLE,
    });
    expect(vi.mocked(sendContactSimpleMail)).not.toHaveBeenCalled();
  });

  it('answers that the address does not exist when its domain has no mail server', async () => {
    const visitor = await connectVisitor({ ipAddress: '10.30.0.4' });
    vi.mocked(verifyEmail).mockResolvedValueOnce({ validFormat: true, validMx: false, validSmtp: null });

    const answer = await ask(visitor, contact, USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND);

    expect(answer.responses.map(contentOf)).toContain('This email address does not exist.');
  });

  it('closes the form on cancel', async () => {
    const visitor = await connectVisitor({ ipAddress: '10.30.0.5' });

    const answer = await ask(visitor, {}, USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL);

    expect(answer.responses.map(contentOf)).toContain('Contact cancelled.');
    expect(answer.input?.type).toBe(INPUT_TYPE.DEFAULT);
  });
});
