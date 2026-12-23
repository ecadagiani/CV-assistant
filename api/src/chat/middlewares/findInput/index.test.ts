import { describe, expect, it } from 'vitest';

import { INTENTS } from '#resources/constants/intents.ts';
import { PAYLOADS } from '#resources/constants/payloads.ts';
import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { FakeMessage } from '../../../../test/helpers/chatFakes.ts';

import {
  fakeConversation,
  fakeMessage,
  payloadMessage,
  runMiddleware,
  textMessage,
} from '../../../../test/helpers/chatFakes.ts';
import { ERROR_CODES, INPUT_TYPE, USER_MESSAGE_TYPE } from '../../../constants.ts';
import findInputMiddleware from './index.ts';

const DEFAULT_INPUT = { data: {}, type: INPUT_TYPE.DEFAULT };
const contact = { body: 'Hello', email: 'visitor@example.com', name: 'Visitor' };

async function inputOf(message: FakeMessage, conversation = fakeConversation()): Promise<unknown> {
  await runMiddleware(findInputMiddleware, message, { conversation });
  return message.input;
}

function contactError(name: string) {
  return fakeMessage({
    error: { name },
    userMessage: { content: contact, type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND },
  });
}

describe('findInput middleware', () => {
  it('shows the text input when a new visitor opens the chat', async () => {
    expect(await inputOf(fakeMessage({ isInitiate: true, isNewConversation: true }))).toStrictEqual(DEFAULT_INPUT);
  });

  it('shows the input of the last answer again when a known visitor reloads the page', async () => {
    const conversation = fakeConversation();
    const previous = { data: contact, type: INPUT_TYPE.CONTACT_SIMPLE };
    conversation.findLastMessageNotEmpty.mockResolvedValueOnce({ input: previous });

    expect(await inputOf(fakeMessage({ isInitiate: true }), conversation)).toBe(previous);
  });

  it('shows the text input on reload when the conversation has no previous answer, or one without input', async () => {
    expect(await inputOf(fakeMessage({ isInitiate: true }))).toStrictEqual(DEFAULT_INPUT);

    const conversation = fakeConversation();
    conversation.findLastMessageNotEmpty.mockResolvedValueOnce({ input: { data: {} } });
    expect(await inputOf(fakeMessage({ isInitiate: true }), conversation)).toStrictEqual(DEFAULT_INPUT);
  });

  it('opens the contact form on the contact button or intent', async () => {
    const empty = { data: { body: undefined, email: undefined, name: undefined }, type: INPUT_TYPE.CONTACT_SIMPLE };

    expect(await inputOf(payloadMessage(PAYLOADS.CONTACT_SIMPLE))).toStrictEqual(empty);
    expect(await inputOf(textMessage('contact', { intent: { displayName: INTENTS.Q_CONTACT_SIMPLE } }))).toStrictEqual(
      empty,
    );
  });

  it('opens the contact form that the LLM displays, and the text input under its other layouts', async () => {
    const answer = (name: string) =>
      textMessage('question', { responseId: RESPONSE_ID.R_LLM, toolCalls: [{ input: {}, name }] });

    expect(await inputOf(answer('show_contact_form'))).toMatchObject({ type: INPUT_TYPE.CONTACT_SIMPLE });
    expect(await inputOf(answer('show_timeline'))).toStrictEqual(DEFAULT_INPUT);
  });

  it.each([ERROR_CODES.INVALID_EMAIL_ADDRESS_ERROR, ERROR_CODES.INVALID_EMAIL_FORMAT_ERROR])(
    'keeps the whole form and says that its address is refused after %s',
    async (name) => {
      expect(await inputOf(contactError(name))).toStrictEqual({
        data: contact,
        refusedField: 'email',
        type: INPUT_TYPE.CONTACT_SIMPLE,
      });
    },
  );

  it.each([ERROR_CODES.TOO_MANY_EMAILS_SENDED_AT_TIME, ERROR_CODES.TOO_MANY_SIMPLE_CONTACT_BY_USER, 'Error'])(
    'keeps the whole form after %s, which is not the fault of the address',
    async (name) => {
      expect(await inputOf(contactError(name))).toStrictEqual({ data: contact, type: INPUT_TYPE.CONTACT_SIMPLE });
    },
  );

  it('shows the text input after an ordinary message', async () => {
    expect(await inputOf(textMessage('hello'))).toStrictEqual(DEFAULT_INPUT);
  });
});
