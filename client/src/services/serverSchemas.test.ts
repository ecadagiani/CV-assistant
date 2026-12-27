import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ERROR_PAYLOAD, SERVER_MESSAGES, WAITING_PAYLOAD } from '../../test/helpers/serverPayloads';
import { parseRetryDelay, parseServerResponses, parseStartResponse, parseStreamChunk } from './serverSchemas';

const DATE = '2026-12-07T10:00:00.000Z';
const HELLO = { content: 'Hello', date: DATE, id: 'hello', type: 'TEXT_RESPONSE' };

// what the client cannot read is reported there
beforeEach(() => {
  vi.spyOn(console, 'error').mockReturnValue();
});

describe('parseServerResponses', () => {
  it.each(Object.entries(SERVER_MESSAGES))('should read the message %s of the API', (_name, message) => {
    const parsed = parseServerResponses({ responses: [message] });

    expect(parsed?.responses).toMatchObject([{ id: message.id, type: message.type }]);
  });

  it('should read the answer that the API gives after an error', () => {
    expect(parseServerResponses(ERROR_PAYLOAD)).toStrictEqual(ERROR_PAYLOAD);
  });

  it('should read the answer that the API gives while the LLM thinks', () => {
    expect(parseServerResponses(WAITING_PAYLOAD)).toStrictEqual(WAITING_PAYLOAD);
  });

  it('should drop a key that the contract does not have', () => {
    const parsed = parseServerResponses({ responses: [{ ...HELLO, internal: 'note' }] });

    expect(parsed).toStrictEqual({ responses: [HELLO] });
  });

  it.each([
    ['an unknown type', { content: 'Hello', date: DATE, id: 'm1', type: 'HOLOGRAM' }],
    ['no date', { content: 'Hello', id: 'm1', type: 'TEXT_RESPONSE' }],
    ['the content of another type', { content: 'Hello', date: DATE, id: 'm1', type: 'FILE' }],
  ])('should keep the place of a message with %s', (_case, message) => {
    const parsed = parseServerResponses({ responses: [message, HELLO] });

    expect(parsed?.responses).toMatchObject([{ id: 'm1', type: 'UNREADABLE' }, HELLO]);
  });

  it('should give an id to a message that it cannot read at all', () => {
    const parsed = parseServerResponses({ responses: [null] });

    expect(parsed?.responses).toMatchObject([{ id: expect.stringContaining('unreadable-') as string }]);
  });

  it('should report a message that it cannot read', () => {
    const message = { content: 'Hello', date: DATE, id: 'm1', type: 'HOLOGRAM' };

    parseServerResponses({ responses: [message] });

    expect(console.error).toHaveBeenCalledExactlyOnceWith(
      'Invalid message from the server',
      expect.any(Array),
      message,
    );
  });

  it('should give the question field back when the form is unknown', () => {
    const parsed = parseServerResponses({ input: { data: {} }, responses: [] });

    expect(parsed).toStrictEqual({ input: { data: {}, type: 'DEFAULT' }, responses: [] });
  });

  it('should keep a null form, which leaves the one of the page', () => {
    expect(parseServerResponses({ input: null, responses: [] })).toStrictEqual({ input: null, responses: [] });
  });

  it.each([
    ['buttons', [{ payload: 'skills' }]],
    ['completesResponseId', 3],
    ['keepWaiting', 'yes'],
    ['language', 3],
    ['languageSource', 'guess'],
  ])('should leave out only %s when it is not valid', (part, value) => {
    const parsed = parseServerResponses({ [part]: value, responses: [HELLO] });

    expect(parsed).toStrictEqual({ [part]: undefined, responses: [HELLO] });
  });

  it.each([null, undefined, 'text', [], {}, { responses: 'none' }])(
    'should give nothing when there is no list of messages: %j',
    (payload) => {
      expect(parseServerResponses(payload)).toBeNull();
    },
  );
});

describe('parseStartResponse', () => {
  it('should read the history of the conversation', () => {
    const answer = {
      conversationId: 'conversation-1',
      responses: [SERVER_MESSAGES.USER_MESSAGE, SERVER_MESSAGES.USER_MESSAGE_WITHOUT_TYPE, SERVER_MESSAGES.FILE],
      userSecret: 'secret-1',
    };

    expect(parseStartResponse(answer)).toStrictEqual(answer);
  });

  it.each([{ en: 'Fictional developer', fr: 'Développeur fictif' }, 'Fictional developer'])(
    'should read the headline %j',
    (headline) => {
      const parsed = parseStartResponse({ conversationId: 'c', headline, responses: [], userSecret: 'u' });

      expect(parsed?.headline).toStrictEqual(headline);
    },
  );

  it('should leave out only the headline when it lacks a language', () => {
    const answer = { conversationId: 'conversation-1', responses: [HELLO], userSecret: 'secret-1' };

    const parsed = parseStartResponse({ ...answer, headline: { en: 'Fictional developer' } });

    expect(parsed).toStrictEqual({ ...answer, headline: undefined });
  });

  it.each([
    { conversationId: 'conversation-1', responses: [] },
    { responses: [], userSecret: 'secret-1' },
    { conversationId: 1, responses: [], userSecret: 'secret-1' },
  ])('should give nothing when the conversation id or the secret is missing: %j', (answer) => {
    expect(parseStartResponse(answer)).toBeNull();
  });
});

describe('parseStreamChunk', () => {
  it('should read a piece of text', () => {
    const chunk = { content: 'Robin', isDone: false, messageId: 'm1' };

    expect(parseStreamChunk(chunk)).toStrictEqual(chunk);
  });

  it.each([null, {}, { content: 'Robin', isDone: 'no', messageId: 'm1' }, { content: 'Robin', isDone: true }])(
    'should give nothing when it is not one: %j',
    (payload) => {
      expect(parseStreamChunk(payload)).toBeNull();
    },
  );

  it('should report what it cannot read', () => {
    parseStreamChunk({ content: 'Robin' });

    expect(console.error).toHaveBeenCalledExactlyOnceWith(
      'Invalid send_stream payload from the server, ignored',
      expect.any(Array),
      { content: 'Robin' },
    );
  });
});

describe('parseRetryDelay', () => {
  it.each([0, 1000])('should read a delay of %i ms', (delay) => {
    expect(parseRetryDelay({ 'retry-ms': delay })).toBe(delay);
  });

  it.each([null, {}, { 'retry-ms': '1000' }])('should give nothing when there is no delay: %j', (payload) => {
    expect(parseRetryDelay(payload)).toBeNull();
  });
});
