/** The shapes sent to the front: a whole conversation, an error and a waiting message. */
import { beforeAll, describe, expect, it } from 'vitest';

import { PAYLOADS } from '#resources/constants/payloads.ts';

import { INPUT_TYPE, RESPONSE_TYPE } from '../../constants.ts';
import initI18n from '../../infra/i18n/index.ts';
import * as format from './index.ts';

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
const formatModelMessageToFront = format.formatModelMessageToFront as (message: unknown) => FrontMessage;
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
  responses: [{ content: `answer ${id}`, noDelay: true, noScroll: false, type: RESPONSE_TYPE.TEXT_RESPONSE }],
  userMessage: `question ${id}`,
  ...fields,
});

describe('formatConversationToFront', () => {
  it('sorts the messages by date and interleaves the user messages with the bot responses', () => {
    const conversation = {
      messages: [message('b', '2026-01-02'), message('a', '2026-01-01', { buttons: [{ payload: 'P' }] })],
    };

    expect(
      formatConversationToFront(conversation).responses.map(({ content, id, isUser }) => [id, content, isUser]),
    ).toStrictEqual([
      ['a_user_message', 'question a', true],
      ['a_response0', 'answer a', false],
      ['b_user_message', 'question b', true],
      ['b_response0', 'answer b', false],
    ]);
  });

  it('takes the buttons and input of the last message that has responses', () => {
    const input = { data: {}, type: INPUT_TYPE.DEFAULT };
    const conversation = {
      messages: [
        message('a', '2026-01-01', { buttons: [{ payload: 'P' }], input }),
        message('b', '2026-01-02', { buttons: [{ payload: 'ignored' }], responses: [] }),
      ],
    };

    const { buttons, input: lastInput } = formatConversationToFront(conversation);

    expect([buttons, lastInput]).toStrictEqual([[{ payload: 'P' }], input]);
  });

  it('returns no buttons and a null input for an empty conversation', () => {
    expect(formatConversationToFront({ messages: [] })).toStrictEqual({ buttons: [], input: null, responses: [] });
  });
});

describe('formatModelMessageToFront', () => {
  it('numbers the responses after the message id', () => {
    const formatted = formatModelMessageToFront(message('m', '2026-01-01', { language: 'fr' }));

    expect(formatted.language).toBe('fr');
    expect(formatted.responses[0]).toMatchObject({ id: 'm_response0', isUser: false, noDelay: true });
  });

  it.each([
    [true, 'm_response0'],
    [false, undefined],
    [undefined, undefined],
  ])('names the response it completes when the LLM generated the answer (%s)', (generated, completesResponseId) => {
    expect(formatModelMessageToFront(message('m', '2026-01-01', { generated }))).toMatchObject({ completesResponseId });
  });
});

describe('formatErrorResponseToFront', () => {
  it('defaults to three buttons in both languages, a default input and the error text', () => {
    const formatted = formatErrorResponseToFront({ language: 'en' });

    expect(formatted.buttons.map(({ payload }) => payload)).toStrictEqual([
      PAYLOADS.WHO_IS_EDEN,
      PAYLOADS.EXPERIENCE,
      PAYLOADS.SKILLS,
    ]);
    expect(formatted.buttons[0]?.text).toStrictEqual({ en: 'Who is Robin?', fr: expect.any(String) as string });
    expect(formatted.input).toStrictEqual({ data: {}, type: INPUT_TYPE.DEFAULT });
    expect(formatted.responses[0]).toMatchObject({
      id: expect.stringMatching(/^error_/) as string,
      type: RESPONSE_TYPE.TEXT_RESPONSE,
    });
  });

  it('keeps the given buttons, input and text key', () => {
    const formatted = formatErrorResponseToFront({
      buttons: [],
      input: { type: 'x' },
      language: 'en',
      text: 'button:skills',
    });

    expect([formatted.buttons, formatted.input, formatted.responses[0]?.content]).toStrictEqual([
      [],
      { type: 'x' },
      'Skills',
    ]);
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
