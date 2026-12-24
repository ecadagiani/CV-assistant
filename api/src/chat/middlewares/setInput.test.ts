import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';

import { fakeContext, fakeConversation, fakeMessage, textMessage } from '../../../test/helpers/chatFakes.ts';
import { chooseInput, setInput } from './setInput.ts';

describe('chooseInput', () => {
  it('should show the text field when the answer needs no form', () => {
    expect(chooseInput(textMessage('hello'))).toStrictEqual({ data: {}, type: 'DEFAULT' });
  });

  it('should show an empty contact form when the visitor asks for it', () => {
    const message = fakeMessage({ questionId: 'Q_CONTACT_SIMPLE' });

    expect(chooseInput(message)).toStrictEqual({
      data: { body: undefined, email: undefined, name: undefined },
      type: 'CONTACT_SIMPLE',
    });
  });

  it.each([
    ['show_contact_form', 'CONTACT_SIMPLE'],
    ['show_timeline', 'DEFAULT'],
  ])('should show the input that goes with the layout when the LLM calls %s', (name, type) => {
    const message = fakeMessage({ responseId: 'R_LLM', toolCalls: [{ input: {}, name }] });

    expect(chooseInput(message)).toMatchObject({ type });
  });

  it.each(['InvalidEmailAddressError', 'InvalidEmailFormatError'])(
    'should point at the address in the form when the message was not sent because of an %s',
    (name) => {
      const message = fakeMessage({
        error: { name },
        userMessage: {
          content: { body: 'Hello', email: 'sam@example.test', name: 'Sam' },
          type: 'CONTACT_SIMPLE_SEND',
        },
      });

      expect(chooseInput(message)).toStrictEqual({
        data: { body: 'Hello', email: 'sam@example.test', name: 'Sam' },
        refusedField: 'email',
        type: 'CONTACT_SIMPLE',
      });
    },
  );

  it.each(['TooManyContactsError', 'TooManyEmailsError', 'Error'])(
    'should show the form as the visitor filled it when the message was not sent because of a %s',
    (name) => {
      const message = fakeMessage({
        error: { name },
        userMessage: {
          content: { body: 'Hello', email: 'sam@example.test', name: 'Sam' },
          type: 'CONTACT_SIMPLE_SEND',
        },
      });

      expect(chooseInput(message)).toStrictEqual({
        data: { body: 'Hello', email: 'sam@example.test', name: 'Sam' },
        type: 'CONTACT_SIMPLE',
      });
    },
  );

  it('should show the text field when the visitor asks something else after a contact form', () => {
    const message = textMessage('Where do you live?', { responseId: 'R_LIVING_REGION' });
    const previousMessage = fakeMessage({ input: { data: {}, type: 'CONTACT_SIMPLE' } });

    expect(chooseInput(message, previousMessage)).toStrictEqual({ data: {}, type: 'DEFAULT' });
  });

  it('should show the text field when the page is opened again after an error, which has no input', () => {
    const message = fakeMessage({ responseId: 'R_EMPTY' });
    const previousMessage = fakeMessage({ input: { data: {} }, responseId: 'R_ERROR' });

    expect(chooseInput(message, previousMessage)).toStrictEqual({ data: {}, type: 'DEFAULT' });
  });
});

describe('setInput', () => {
  it('should show the last input again when the page is opened again', async () => {
    const message = fakeMessage({ responseId: 'R_EMPTY' });
    const previousMessage = fakeMessage({
      _id: new Types.ObjectId('0000000000000000000000e2'),
      input: { data: { body: 'Hello' }, type: 'CONTACT_SIMPLE' },
    });
    const conversation = fakeConversation({ messages: [previousMessage, message] });

    await setInput(fakeContext({ conversation, message }), vi.fn());

    expect(message.input).toStrictEqual({ data: { body: 'Hello' }, type: 'CONTACT_SIMPLE' });
  });
});
