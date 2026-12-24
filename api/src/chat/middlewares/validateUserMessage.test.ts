import { describe, expect, it } from 'vitest';

import { runMiddleware } from '../../../test/helpers/chatFakes.ts';
import { TEST_SETTINGS } from '../../../test/helpers/fakeSettings.ts';
import { USER_MESSAGE_TYPE } from '../../constants.ts';
import validateUserMessageMiddleware from './validateUserMessage.ts';

async function cleaned(userMessage: unknown): Promise<unknown> {
  return (await runMiddleware(validateUserMessageMiddleware, userMessage)).passed;
}

describe('validateUserMessage middleware', () => {
  it.each([
    ['a string', 'hello', 'send_userMessage argument is not an object'],
    ['null', null, 'send_userMessage type is invalid'],
    ['no type', { content: { text: 'hello' } }, 'send_userMessage type is invalid'],
    ['an unknown type', { type: 'HACK' }, 'send_userMessage type is invalid'],
    ['a type that is not a string', { type: ['DEFAULT'] }, 'send_userMessage type is invalid'],
  ])('rejects %s', async (_label, userMessage, error) => {
    await expect(cleaned(userMessage)).rejects.toThrow(error);
  });

  it('rejects a field that is not a string', async () => {
    const userMessage = { content: { text: ['hello'] }, type: USER_MESSAGE_TYPE.DEFAULT };

    await expect(cleaned(userMessage)).rejects.toThrow(TypeError);
  });

  it('trims a free text, keeps it as typed and keeps only the known fields', async () => {
    const userMessage = {
      content: { payload: ' summary ', text: "  <b>What's up?</b>  ", unknown: 'x' },
      extra: true,
      language: ' fr ',
      type: USER_MESSAGE_TYPE.DEFAULT,
    };

    expect(await cleaned(userMessage)).toStrictEqual({
      content: { payload: 'summary', text: "<b>What's up?</b>" },
      language: 'fr',
      type: USER_MESSAGE_TYPE.DEFAULT,
    });
  });

  it('cuts a free text at USER_TEXT_INTENT_MAX_LENGTH and the language at 3 characters', async () => {
    const result = (await cleaned({
      content: { text: 'a'.repeat(300) },
      language: 'english',
      type: USER_MESSAGE_TYPE.DEFAULT,
    })) as { content: { payload: string; text: string }; language: string };

    expect(result.content.text).toHaveLength(TEST_SETTINGS.USER_TEXT_INTENT_MAX_LENGTH);
    expect(result.content.payload).toBe('');
    expect(result.language).toBe('eng');
  });

  it('cuts a text at its length as typed, whatever its characters', async () => {
    const max = TEST_SETTINGS.USER_TEXT_INTENT_MAX_LENGTH;
    const result = await cleaned({ content: { text: `'&"<>${"'".repeat(max)}` }, type: USER_MESSAGE_TYPE.DEFAULT });

    expect(result).toMatchObject({ content: { text: `'&"<>${"'".repeat(max - 5)}` } });
  });

  it('cleans the three fields of the contact form with their own limits', async () => {
    const result = await cleaned({
      content: { body: ` ${'b'.repeat(9000)}`, email: ' visitor@example.com ', name: "Robin <O'Neil>" },
      type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND,
    });

    expect(result).toStrictEqual({
      content: { body: 'b'.repeat(8192), email: 'visitor@example.com', name: "Robin <O'Neil>" },
      language: '',
      type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND,
    });
  });

  it.each([USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL, USER_MESSAGE_TYPE.INITIATE])(
    'keeps no content for %s',
    async (type) => {
      expect(await cleaned({ content: { text: 'ignored' }, language: 'en', type })).toStrictEqual({
        language: 'en',
        type,
      });
    },
  );
});
