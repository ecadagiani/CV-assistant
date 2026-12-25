/** The text of a visitor goes everywhere as they typed it: only the HTML of the contact email escapes it. */
import { describe, expect, it, vi } from 'vitest';

import type * as EmailController from '../../src/controllers/emailController/index.ts';

import { INPUT_TYPE, USER_MESSAGE_TYPE } from '../../src/constants.ts';
import { sendContactEmail } from '../../src/controllers/emailController/index.ts';
import { getSetting } from '../../src/controllers/settingController/index.ts';
import { useChatServer } from './helpers/chatServer.ts';
import { useTestDatabase } from './helpers/database.ts';
import { ANY_ANSWER, lastLlmRequest, scriptLlm } from './helpers/fakeChatProvider.ts';
import { detectDialogflowIntent } from './helpers/fakeDialogflow.ts';
import { ask, connectVisitor, sendMessage } from './helpers/visitor.ts';

const { sendMail } = vi.hoisted(() => ({ sendMail: vi.fn() }));
vi.mock('nodemailer', () => ({ default: { createTransport: () => ({ sendMail }) } }));

useTestDatabase();
useChatServer();

const CONTACT = {
  body: "J'ai un projet <urgent> & l'équipe est prête",
  email: "o'neil@example.com",
  name: "Sam O'Neil",
};

describe('the text of a visitor', () => {
  it('should reach Dialogflow, the LLM and MongoDB as typed', async () => {
    const visitor = await connectVisitor({ language: 'fr' });
    const text = "Qu'est-ce que Robin a fait dans l'entreprise d'avant ? ".repeat(5).slice(0, 250);
    expect(text).toHaveLength(250);
    expect(text.length).toBeLessThanOrEqual(await getSetting('USER_TEXT_INTENT_MAX_LENGTH')); // or it would be cut
    scriptLlm(ANY_ANSWER);

    const { saved } = await ask(visitor, text);

    expect(detectDialogflowIntent).toHaveBeenCalledExactlyOnceWith(expect.anything(), 'fr', text);
    expect(lastLlmRequest().messages.at(-1)).toStrictEqual({ content: text, role: 'user' });
    expect(saved.userMessage?.content?.text).toBe(text);
  });

  it('should come back as typed in the contact form when the email address is refused', async () => {
    const visitor = await connectVisitor();
    const content = { ...CONTACT, email: 'not-an-email' };

    const { answer } = await sendMessage(visitor, { content, type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND });

    expect(answer.input).toStrictEqual({ data: content, refusedField: 'email', type: INPUT_TYPE.CONTACT_SIMPLE });
  });

  it('should be escaped once in the HTML of the contact email, and not in its subject', async () => {
    const visitor = await connectVisitor();
    const { sendContactEmail: sendRealEmail } = await vi.importActual<typeof EmailController>(
      '../../src/controllers/emailController/index.ts',
    );
    vi.mocked(sendContactEmail).mockImplementationOnce(sendRealEmail);

    await sendMessage(visitor, { content: CONTACT, type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND });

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
