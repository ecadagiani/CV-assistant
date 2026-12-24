/** The contact form over a real socket: what leaves, what is refused, and what the form keeps of a refused message. */
import mongoose from 'mongoose';
import { resolveMx } from 'node:dns/promises';
import { describe, expect, it, vi } from 'vitest';

import { PAYLOADS } from '#resources/constants/payloads.ts';
import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { Visitor } from './helpers/chatClient.ts';

import { INPUT_TYPE, USER_MESSAGE_TYPE } from '../../src/constants.ts';
import { sendContactSimpleMail } from '../../src/controllers/emailController/index.ts';
import { formatConversationToFront } from '../../src/controllers/formatController.ts';
import { ConversationModel } from '../../src/models/conversation.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import { TooManyEmailsSendedAtTime } from '../../src/utils/errors.ts';
import { ask, connectVisitor, contentOf, EVENT_TIMEOUT_MS, nextEvent, useChatServer } from './helpers/chatClient.ts';
import { useTestDatabase } from './helpers/database.ts';

useTestDatabase();
useChatServer();

const CONTACT = { body: 'Hello Robin', email: 'visitor@example.com', name: 'Visitor' };

const send = (visitor: Visitor, content = CONTACT) => ask(visitor, content, USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND);

describe('contact form', () => {
  it('opens on the contact button', async () => {
    const answer = await ask(await connectVisitor(), { payload: PAYLOADS.CONTACT_SIMPLE, text: 'Contact' });

    expect(answer.input).toStrictEqual({ data: {}, type: INPUT_TYPE.CONTACT_SIMPLE });
    expect(answer.buttons).toStrictEqual([]);
  });

  it('sends the email, and closes', async () => {
    const visitor = await connectVisitor();

    const answer = await send(visitor);

    expect(answer.responses.map(contentOf)).toContain('Message sent.');
    expect(answer.input?.type).toBe(INPUT_TYPE.DEFAULT);
    expect(vi.mocked(sendContactSimpleMail)).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ _id: new mongoose.Types.ObjectId(visitor.userId) }),
      CONTACT.email,
      CONTACT.name,
      CONTACT.body,
    );
  });

  it('closes on cancel', async () => {
    const answer = await ask(await connectVisitor(), {}, USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL);

    expect(answer.responses.map(contentOf)).toContain('Contact cancelled.');
    expect(answer.input?.type).toBe(INPUT_TYPE.DEFAULT);
  });
});

describe('a refused contact message', () => {
  it('opens the form again and names its address when it is not one', async () => {
    const contact = { ...CONTACT, email: 'not-an-email' };

    const answer = await send(await connectVisitor(), contact);

    expect(answer.responses.map(contentOf)).toContain('This email format is invalid.');
    expect(answer.input).toStrictEqual({ data: contact, refusedField: 'email', type: INPUT_TYPE.CONTACT_SIMPLE });
    expect(vi.mocked(sendContactSimpleMail)).not.toHaveBeenCalled();
  });

  it('opens the form again and names its address when the domain has no mail server', async () => {
    vi.mocked(resolveMx).mockResolvedValueOnce([]);

    const answer = await send(await connectVisitor());

    expect(answer.responses.map(contentOf)).toContain('This email address does not exist.');
    expect(answer.input).toStrictEqual({ data: CONTACT, refusedField: 'email', type: INPUT_TYPE.CONTACT_SIMPLE });
    expect(vi.mocked(sendContactSimpleMail)).not.toHaveBeenCalled();
  });

  it('still names the refused address after a reload', async () => {
    const visitor = await connectVisitor();
    const contact = { ...CONTACT, email: 'not-an-email' };
    await send(visitor, contact);
    const { conversationId } = visitor;
    await expect
      .poll(() => MessageModel.countDocuments({ conversation: conversationId, 'input.refusedField': 'email' }))
      .toBe(1);

    const welcome = nextEvent(visitor.socket);
    visitor.socket.emit('send_init', { conversationId });

    expect((await welcome).input).toStrictEqual({
      data: contact,
      refusedField: 'email',
      type: INPUT_TYPE.CONTACT_SIMPLE,
    });
  });

  it.each([
    ['the server already sends too many', (): Error => new TooManyEmailsSendedAtTime()],
    ['the mail server fails', (): Error => new Error('SMTP down')],
  ])('opens the form again as it was when %s', async (_reason, makeError) => {
    vi.mocked(sendContactSimpleMail).mockRejectedValueOnce(makeError());

    const answer = await send(await connectVisitor());

    expect(answer.input).toStrictEqual({ data: CONTACT, type: INPUT_TYPE.CONTACT_SIMPLE });
  });

  it('opens the form again as it was when the visitor wrote less than 30 seconds before', async () => {
    const visitor = await connectVisitor();
    await send(visitor);

    const answer = await send(visitor);

    expect(answer.responses.map(contentOf)).toContain('You already sent a message.');
    expect(answer.input).toStrictEqual({ data: CONTACT, type: INPUT_TYPE.CONTACT_SIMPLE });
    expect(vi.mocked(sendContactSimpleMail)).toHaveBeenCalledOnce();
  });

  it('leaves the form that is on the page when the server fails, then shows the text input after a reload', async () => {
    const visitor = await connectVisitor();
    const failure = nextEvent(visitor.socket);
    visitor.socket.emit('send_userMessage', {
      content: null,
      language: 'en',
      type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND,
    });

    const answer = await failure;
    expect(answer.responses.map(contentOf)).toStrictEqual(['An error occurred.']);
    expect(answer).not.toHaveProperty('input');

    // the error middleware sends the answer, then saves it
    const { conversationId } = visitor;
    await expect
      .poll(() => MessageModel.countDocuments({ conversation: conversationId, responseId: RESPONSE_ID.R_ERROR }), {
        timeout: EVENT_TIMEOUT_MS,
      })
      .toBe(1);
    const conversation = await ConversationModel.findByIdWithPopulate(conversationId);
    expect(conversation && formatConversationToFront(conversation).input).toBeNull();

    const welcome = nextEvent(visitor.socket);
    visitor.socket.emit('send_init', { conversationId });
    expect((await welcome).input).toStrictEqual({ data: {}, type: INPUT_TYPE.DEFAULT });
  });
});
