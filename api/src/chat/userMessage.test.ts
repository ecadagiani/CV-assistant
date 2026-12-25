import { describe, expect, it, vi } from 'vitest';
import { ZodError } from 'zod';

import { SETTINGS } from '../../test/helpers/fakeSettings.ts';
import { getSettings } from '../controllers/settingController/index.ts';
import { parseUserMessage } from './userMessage.ts';

describe('parseUserMessage', () => {
  it.each([
    ['a text', 'hello'],
    ['nothing', null],
    ['no type', { content: { text: 'hello' } }],
    ['a type that does not exist', { content: { text: 'hello' }, type: 'HACK' }],
    ['a list as type', { content: { text: 'hello' }, type: ['DEFAULT'] }],
    ['a greeting, which only the server creates', { type: 'INITIATE' }],
    ['a question without content', { type: 'DEFAULT' }],
    ['a list as text', { content: { text: ['hello'] }, type: 'DEFAULT' }],
  ])('should refuse %s', async (_case, payload) => {
    await expect(parseUserMessage(payload)).rejects.toThrow(ZodError);
  });

  it('should keep a question as typed, without the spaces around it', async () => {
    const payload = { content: { payload: '', text: "  <b>What's up?</b>  " }, language: 'fr', type: 'DEFAULT' };

    expect(await parseUserMessage(payload)).toStrictEqual({
      content: { payload: '', text: "<b>What's up?</b>" },
      language: 'fr',
      type: 'DEFAULT',
    });
  });

  it('should keep the message of the contact form', async () => {
    const payload = {
      content: { body: 'Hello', email: ' robin@example.test ', name: "Robin <O'Neil>" },
      language: 'en',
      type: 'CONTACT_SIMPLE_SEND',
    };

    expect(await parseUserMessage(payload)).toStrictEqual({
      content: { body: 'Hello', email: 'robin@example.test', name: "Robin <O'Neil>" },
      language: 'en',
      type: 'CONTACT_SIMPLE_SEND',
    });
  });

  it('should leave out the fields that it does not know', async () => {
    const payload = {
      content: { payload: 'summary', text: 'Summary', unknown: 'x' },
      language: 'en',
      type: 'DEFAULT',
      unknown: true,
    };

    expect(await parseUserMessage(payload)).toStrictEqual({
      content: { payload: 'summary', text: 'Summary' },
      language: 'en',
      type: 'DEFAULT',
    });
  });

  it('should keep no content when the visitor cancels the contact form', async () => {
    const payload = { content: { text: 'ignored' }, language: 'en', type: 'CONTACT_SIMPLE_CANCEL' };

    expect(await parseUserMessage(payload)).toStrictEqual({ language: 'en', type: 'CONTACT_SIMPLE_CANCEL' });
  });

  it('should read a missing text as an empty one', async () => {
    const payload = { content: { text: 'hello' }, type: 'DEFAULT' };

    expect(await parseUserMessage(payload)).toStrictEqual({
      content: { payload: '', text: 'hello' },
      language: '',
      type: 'DEFAULT',
    });
  });

  it.each([
    { field: 'payload', maxLength: 128, type: 'DEFAULT' },
    { field: 'text', maxLength: 30, type: 'DEFAULT' },
    { field: 'body', maxLength: 50, type: 'CONTACT_SIMPLE_SEND' },
    { field: 'email', maxLength: 20, type: 'CONTACT_SIMPLE_SEND' },
    { field: 'name', maxLength: 20, type: 'CONTACT_SIMPLE_SEND' },
  ])('should cut the $field after $maxLength characters', async ({ field, maxLength, type }) => {
    vi.mocked(getSettings).mockResolvedValue({
      ...SETTINGS,
      USER_CONTACT_BODY_MAX_LENGTH: 50,
      USER_TEXT_INTENT_MAX_LENGTH: 30,
      USER_TEXT_MAX_LENGTH: 20,
    });
    const payload = { content: { [field]: 'a'.repeat(200) }, type };

    expect(await parseUserMessage(payload)).toMatchObject({ content: { [field]: 'a'.repeat(maxLength) } });
  });

  it('should cut the language after 3 characters', async () => {
    const payload = { content: { text: 'hello' }, language: 'english', type: 'DEFAULT' };

    expect(await parseUserMessage(payload)).toMatchObject({ language: 'eng' });
  });
});
