/** The shapes sent to the front: a whole conversation, an error and a waiting message. */
import { beforeAll, describe, expect, it } from 'vitest';

import { PAYLOADS } from '#resources/constants/payloads.ts';

import { INPUT_TYPE, RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../constants.ts';
import { initI18n } from '../infra/i18n.ts';
import * as format from './formatController.ts';

type FrontResponse = {
  content: unknown;
  id: string;
  isUser?: boolean;
};
type FrontMessage = {
  buttons: { payload: string; text?: unknown }[];
  input: unknown;
  keepWaiting?: boolean;
  language?: string;
  responses: FrontResponse[];
};

// The tests give partial messages with string ids: loosen the inputs, and read the results as sent to the front
const formatConversationToFront = format.formatConversationToFront as (conversation: unknown) => FrontMessage;
const formatErrorResponseToFront = format.formatErrorResponseToFront as (options?: unknown) => FrontMessage;
const formatModelMessageToFront = format.formatModelMessageToFront as (
  message: unknown,
  conversation: unknown,
) => FrontMessage;
const formatWaitingMessageToFront = format.formatWaitingMessageToFront as (responses: unknown[]) => FrontMessage;

beforeAll(async () => {
  await initI18n();
});

const message = (id: string, createdAt: string, fields: Record<string, unknown> = {}) => ({
  _id: id,
  buttons: [],
  createdAt: new Date(createdAt),
  input: null,
  language: 'en',
  responses: [{ content: `answer ${id}`, noDelay: true, type: RESPONSE_TYPE.TEXT_RESPONSE }],
  userMessage: { content: { text: `question ${id}` }, language: 'en', type: USER_MESSAGE_TYPE.DEFAULT },
  ...fields,
});

describe('formatConversationToFront', () => {
  it('sorts the messages by date and interleaves the user messages with the bot responses', () => {
    const conversation = {
      messages: [message('b', '2026-01-02'), message('a', '2026-01-01', { buttons: [{ payload: 'P' }] })],
    };
    const question = (text: string) => ({ content: { text }, language: 'en', type: USER_MESSAGE_TYPE.DEFAULT });

    expect(
      formatConversationToFront(conversation).responses.map(({ content, id, isUser }) => [id, content, isUser]),
    ).toStrictEqual([
      ['a_user_message', question('question a'), true],
      ['a_response0', 'answer a', false],
      ['b_user_message', question('question b'), true],
      ['b_response0', 'answer b', false],
    ]);
  });

  it.each(['fr', undefined])(
    'gives a question the language it was answered in (%s), not the one of the page',
    (language) => {
      const { responses } = formatConversationToFront({ messages: [message('a', '2026-01-01', { language })] });

      expect(responses[0]?.content).toHaveProperty('language', language);
    },
  );

  it('takes the buttons, the input and the language of the last message that has responses', () => {
    const lastAnswer = {
      buttons: [{ payload: 'P' }],
      input: { data: {}, type: INPUT_TYPE.DEFAULT },
      language: 'fr',
      languageSource: 'request',
    };
    const conversation = {
      messages: [
        message('a', '2026-01-01', lastAnswer),
        message('b', '2026-01-02', { buttons: [{ payload: 'ignored' }], responses: [] }),
      ],
    };

    expect(formatConversationToFront(conversation)).toMatchObject(lastAnswer);
  });

  it('returns no buttons and a null input for an empty conversation', () => {
    expect(formatConversationToFront({ messages: [] })).toMatchObject({ buttons: [], input: null, responses: [] });
  });
});

describe('formatModelMessageToFront', () => {
  it('numbers the responses after the message id', () => {
    const formatted = formatModelMessageToFront(message('m', '2026-01-01', { language: 'fr' }), { messages: [] });

    expect(formatted.language).toBe('fr');
    expect(formatted.responses[0]).toMatchObject({ id: 'm_response0', isUser: false, noDelay: true });
  });

  it.each([
    [true, 'm_response0'],
    [false, undefined],
    [undefined, undefined],
  ])('names the response it completes when the LLM generated the answer (%s)', (generated, completesResponseId) => {
    const formatted = formatModelMessageToFront(message('m', '2026-01-01', { generated }), { messages: [] });

    expect(formatted).toMatchObject({ completesResponseId });
  });

  it.each([
    ['of the last question', '2026-01-02', 'request'],
    ['of a question that another one follows', '2026-01-01', undefined],
  ])('tells what gave its language to the answer %s', (_case, createdAt, languageSource) => {
    const answered = message('m', createdAt, { language: 'fr', languageSource: 'request' });
    const conversation = { messages: [message('a', '2026-01-01'), message('b', '2026-01-02')] };

    expect(formatModelMessageToFront(answered, conversation)).toHaveProperty('languageSource', languageSource);
  });
});

describe('formatErrorResponseToFront', () => {
  it('defaults to three buttons in both languages and the error text, and leaves the input as it is', () => {
    const formatted = formatErrorResponseToFront({ language: 'en' });

    expect(formatted.buttons.map(({ payload }) => payload)).toStrictEqual([
      PAYLOADS.SUMMARY,
      PAYLOADS.EXPERIENCE,
      PAYLOADS.SKILLS,
    ]);
    expect(formatted.buttons[0]?.text).toStrictEqual({ en: 'Summary', fr: expect.any(String) as string });
    expect(formatted).not.toHaveProperty('input');
    expect(formatted.responses[0]).toMatchObject({
      id: expect.stringMatching(/^error_/) as string,
      type: RESPONSE_TYPE.TEXT_RESPONSE,
    });
  });

  it('keeps the given buttons and text key', () => {
    const formatted = formatErrorResponseToFront({ buttons: [], language: 'en', text: 'button:skills' });

    expect([formatted.buttons, formatted.responses[0]?.content]).toStrictEqual([[], 'Skills']);
  });

  it('takes the place of the streamed response it completes', () => {
    expect(formatErrorResponseToFront({ completesResponseId: 'a_response0' })).toMatchObject({
      completesResponseId: 'a_response0',
      responses: [{ id: 'a_response0', type: RESPONSE_TYPE.TEXT_RESPONSE }],
    });
  });

  it('works with no argument', () => {
    expect(formatErrorResponseToFront().responses).toHaveLength(1);
  });
});

describe('formatWaitingMessageToFront', () => {
  it('asks the front to keep waiting and gives each response an id, a date and no delay', () => {
    const formatted = formatWaitingMessageToFront([{ content: 'wait', type: RESPONSE_TYPE.TEXT_RESPONSE }]);

    expect(formatted.keepWaiting).toBe(true);
    expect(formatted.responses[0]).toMatchObject({
      content: 'wait',
      id: expect.stringMatching(/^waiting_/) as string,
      noDelay: true,
    });
  });
});
