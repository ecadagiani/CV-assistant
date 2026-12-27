/** The contact form: what is sent, what is refused, and what the form keeps of a refused message. */
import { resolveMx } from 'node:dns/promises';
import { describe, expect, it, vi } from 'vitest';

import { PAYLOADS } from '#resources/constants/payloads.ts';
import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { Visitor } from './helpers/visitor.ts';

import { INPUT_TYPE, USER_MESSAGE_TYPE } from '../../src/constants.ts';
import { TooManyEmailsError } from '../../src/controllers/emailController/errors.ts';
import { sendContactEmail } from '../../src/controllers/emailController/index.ts';
import { formatConversationToFront } from '../../src/controllers/responsesController/sentResponses.ts';
import { ConversationModel } from '../../src/models/conversation.ts';
import { contentOf } from './helpers/chatEvents.ts';
import { useChatServer } from './helpers/chatServer.ts';
import { useTestDatabase } from './helpers/database.ts';
import { click, connectVisitor, openPage, sendMessage } from './helpers/visitor.ts';

useTestDatabase();
useChatServer();

const CONTACT = { body: 'Hello Robin', email: 'visitor@example.com', name: 'Visitor' };
const CONTACT_WITH_WRONG_EMAIL = { ...CONTACT, email: 'not-an-email' };

function sendForm(visitor: Visitor, content: null | typeof CONTACT = CONTACT) {
  return sendMessage(visitor, { content, type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND });
}

describe('the contact form', () => {
  it('should open, without buttons, when the visitor clicks on the contact button', async () => {
    const visitor = await connectVisitor();

    const { answer } = await click(visitor, { payload: PAYLOADS.CONTACT_SIMPLE, text: 'Contact' });

    expect(answer.input).toStrictEqual({ data: {}, type: INPUT_TYPE.CONTACT_SIMPLE });
    expect(answer.buttons).toStrictEqual([]);
  });

  it('should send an email and close when the visitor sends it', async () => {
    const visitor = await connectVisitor();

    const { answer } = await sendForm(visitor);

    expect(answer.responses.map(contentOf)).toContain('Message sent.');
    expect(answer.input?.type).toBe(INPUT_TYPE.DEFAULT);
    expect(sendContactEmail).toHaveBeenCalledExactlyOnceWith({ ...CONTACT, userSecret: visitor.userSecret });
  });

  it('should close when the visitor cancels', async () => {
    const visitor = await connectVisitor();

    const { answer } = await sendMessage(visitor, { content: {}, type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL });

    expect(answer.responses.map(contentOf)).toContain('Contact cancelled.');
    expect(answer.input?.type).toBe(INPUT_TYPE.DEFAULT);
  });
});

describe('a contact message that is not sent', () => {
  it('should open the form again, on the email address, when it is not one', async () => {
    const visitor = await connectVisitor();

    const { answer } = await sendForm(visitor, CONTACT_WITH_WRONG_EMAIL);

    expect(answer.responses.map(contentOf)).toContain('This email format is invalid.');
    expect(answer.input).toStrictEqual({
      data: CONTACT_WITH_WRONG_EMAIL,
      refusedField: 'email',
      type: INPUT_TYPE.CONTACT_SIMPLE,
    });
    expect(sendContactEmail).not.toHaveBeenCalled();
  });

  it('should open the form again, on the email address, when its domain has no mail server', async () => {
    const visitor = await connectVisitor();
    vi.mocked(resolveMx).mockResolvedValueOnce([]);

    const { answer } = await sendForm(visitor);

    expect(answer.responses.map(contentOf)).toContain('This email address does not exist.');
    expect(answer.input).toStrictEqual({ data: CONTACT, refusedField: 'email', type: INPUT_TYPE.CONTACT_SIMPLE });
    expect(sendContactEmail).not.toHaveBeenCalled();
  });

  it('should still open the form on the refused address when the visitor reloads the page', async () => {
    const visitor = await connectVisitor();
    await sendForm(visitor, CONTACT_WITH_WRONG_EMAIL);

    const { answer } = await openPage(visitor);

    expect(answer.input).toStrictEqual({
      data: CONTACT_WITH_WRONG_EMAIL,
      refusedField: 'email',
      type: INPUT_TYPE.CONTACT_SIMPLE,
    });
  });

  it.each([
    ['the server has sent too many emails', new TooManyEmailsError()],
    ['the mail server fails', new Error('SMTP down')],
  ])('should open the form again, as it was, when %s', async (_reason, error) => {
    const visitor = await connectVisitor();
    vi.mocked(sendContactEmail).mockRejectedValueOnce(error);

    const { answer } = await sendForm(visitor);

    expect(answer.input).toStrictEqual({ data: CONTACT, type: INPUT_TYPE.CONTACT_SIMPLE });
  });

  it('should open the form again, as it was, when the visitor sent one less than 30 seconds before', async () => {
    const visitor = await connectVisitor();
    await sendForm(visitor);

    const { answer } = await sendForm(visitor);

    expect(answer.responses.map(contentOf)).toContain('You already sent a message.');
    expect(answer.input).toStrictEqual({ data: CONTACT, type: INPUT_TYPE.CONTACT_SIMPLE });
    expect(sendContactEmail).toHaveBeenCalledOnce();
  });

  it('should leave the form on the page, until a reload, when the chat fails', async () => {
    const visitor = await connectVisitor();

    const { answer, saved } = await sendForm(visitor, null);

    expect(answer.responses.map(contentOf)).toStrictEqual(['An error occurred.']);
    expect(answer).not.toHaveProperty('input'); // the page keeps the one it shows
    expect(saved.responseId).toBe(RESPONSE_ID.R_ERROR);

    // a page that opens starts from the stored conversation, which has none: it shows the text field
    const conversation = await ConversationModel.findByIdWithPopulate(visitor.conversationId);
    expect(conversation && formatConversationToFront(conversation).input).toBeNull();
    const { answer: greeting } = await openPage(visitor);
    expect(greeting.input).toStrictEqual({ data: {}, type: INPUT_TYPE.DEFAULT });
  });
});
