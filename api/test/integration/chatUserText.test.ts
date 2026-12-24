/**
 * The text of the visitor goes through the chat as they typed it: to Dialogflow, to the LLM, to the database and back
 * to the contact form. Only the HTML of the contact email escapes it.
 */
import { describe, expect, it, vi } from 'vitest';

import type * as EmailController from '../../src/controllers/emailController/index.ts';

import { INPUT_TYPE, USER_MESSAGE_TYPE } from '../../src/constants.ts';
import { sendContactEmail } from '../../src/controllers/emailController/index.ts';
import { detectDialogflowIntent } from '../../src/controllers/nluController.ts';
import { getSetting } from '../../src/controllers/settingController/index.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import { ask, collectStream, connectVisitor, scriptFallbackIntent, useChatServer } from './helpers/chatClient.ts';
import { useTestDatabase } from './helpers/database.ts';
import { lastLlmRequest, scriptLlmStream } from './helpers/fakeChatProvider.ts';

const { sendMail } = vi.hoisted(() => ({ sendMail: vi.fn() }));
vi.mock('nodemailer', () => ({ default: { createTransport: () => ({ sendMail }) } }));

useTestDatabase();
useChatServer();

const contact = {
  body: "J'ai un projet <urgent> & l'équipe est prête",
  email: "o'neil@example.com",
  name: "Sam O'Neil",
};

describe('the text of the visitor', () => {
  it('reaches Dialogflow, the LLM and the database as typed, within the limit of Dialogflow', async () => {
    const text = "Qu'est-ce que Robin a fait dans l'entreprise d'avant ? ".repeat(5).slice(0, 250);
    expect(text).toHaveLength(250);
    expect(text.length).toBeLessThanOrEqual(await getSetting('USER_TEXT_INTENT_MAX_LENGTH'));
    const visitor = await connectVisitor({ language: 'fr' });
    scriptFallbackIntent();
    scriptLlmStream(['Des projets fictifs.'], 5);

    await Promise.all([ask(visitor, { text }), collectStream(visitor.socket)]);

    expect(vi.mocked(detectDialogflowIntent)).toHaveBeenCalledExactlyOnceWith(expect.anything(), 'fr', text);
    expect(lastLlmRequest().messages.at(-1)).toStrictEqual({ content: text, role: 'user' });
    const saved = await MessageModel.findOne({ conversation: visitor.conversationId }).lean();
    expect(saved?.userMessage?.content?.text).toBe(text);
  });

  it('comes back as typed in the contact form after a refused email', async () => {
    const visitor = await connectVisitor({ ipAddress: '10.31.0.1' });

    const answer = await ask(visitor, { ...contact, email: 'not-an-email' }, USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND);

    expect(answer.input).toStrictEqual({
      data: { body: contact.body, email: 'not-an-email', name: contact.name },
      refusedField: 'email',
      type: INPUT_TYPE.CONTACT_SIMPLE,
    });
  });

  it('is escaped once in the HTML of the contact email, and not in its subject', async () => {
    const { sendContactEmail: sendForReal } = await vi.importActual<typeof EmailController>(
      '../../src/controllers/emailController/index.ts',
    );
    vi.mocked(sendContactEmail).mockImplementationOnce(sendForReal);
    const visitor = await connectVisitor({ ipAddress: '10.31.0.2' });

    await ask(visitor, contact, USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND);

    expect(sendMail).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        html: expect.stringContaining('J&#39;ai un projet &lt;urgent&gt; &amp; l&#39;équipe est prête') as string,
        subject: "Webchat CV - Un nouveau message de Sam O'Neil",
      }),
    );
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({ html: expect.stringContaining('href="mailto:o&#39;neil@example.com"') as string }),
    );
  });
});
