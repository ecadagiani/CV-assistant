import type { MockInstance } from 'vitest';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ERROR_PAYLOAD, SERVER_MESSAGES, WAITING_PAYLOAD } from '../../test/helpers/serverPayloads.ts';
import { INPUT_TYPE, UNREADABLE } from '../constants/index.ts';
import { parseRetryDelay, parseServerResponses, parseStartResponse, parseStreamChunk } from './serverSchemas.ts';

const DATE = '2026-12-07T10:00:00.000Z';
const hello = { content: 'Hello', date: DATE, id: 'm1', type: 'TEXT_RESPONSE' };

/** The keys of the API resources that the contract leaves out, because the client reads none of them. */
const UNREAD_KEYS = new Set(['categories', 'entityCompany']);
const withoutUnreadKeys = (value: unknown): unknown =>
  JSON.parse(JSON.stringify(value, (key, child: unknown) => (UNREAD_KEYS.has(key) ? undefined : child)));

let consoleError: MockInstance<typeof console.error>;
beforeEach(() => {
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  consoleError.mockRestore();
});

describe('parseServerResponses', () => {
  it.each(Object.entries(SERVER_MESSAGES))('accepts the %s message the API sends', (_name, message) => {
    const parsed = parseServerResponses({ responses: [message] });

    expect(parsed?.responses).toStrictEqual([withoutUnreadKeys(message)]);
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('accepts the error and the waiting payloads of the API', () => {
    expect(parseServerResponses(ERROR_PAYLOAD)).toStrictEqual(ERROR_PAYLOAD);
    expect(parseServerResponses(WAITING_PAYLOAD)).toStrictEqual(WAITING_PAYLOAD);
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('drops the keys the contract does not have', () => {
    const parsed = parseServerResponses({ responses: [SERVER_MESSAGES.EVENT] });

    expect(parsed?.responses[0]).not.toHaveProperty('content.entityCompany');
  });

  it('accepts an event whose captures have a CSS width', () => {
    const event = { ...SERVER_MESSAGES.EVENT.content, capturesOptions: { width: '265px' } };
    const parsed = parseServerResponses({ responses: [{ ...SERVER_MESSAGES.EVENT, content: event }] });

    expect(parsed?.responses[0]).toHaveProperty('content.capturesOptions.width', '265px');
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('reports a message it cannot read, and keeps its place among the others', () => {
    const unknownType = { content: 'Hello', date: DATE, id: 'm2', type: 'HOLOGRAM' };
    const noDate = { content: 'Hello', id: 'm3', type: 'TEXT_RESPONSE' };
    const wrongContent = { content: 'not a file', date: DATE, id: 'm4', type: 'FILE' };

    const parsed = parseServerResponses({ responses: [unknownType, hello, noDate, wrongContent, null] });

    expect(parsed?.responses.map(({ id, type }) => [id, type])).toStrictEqual([
      ['m2', UNREADABLE],
      ['m1', 'TEXT_RESPONSE'],
      ['m3', UNREADABLE],
      ['m4', UNREADABLE],
      [expect.any(String), UNREADABLE],
    ]);
    expect(consoleError).toHaveBeenCalledTimes(4);
  });

  it('falls back to the default input when the input is invalid, as for a stored message without its type', () => {
    const parsed = parseServerResponses({ input: { data: {} }, responses: [hello] });

    expect(parsed).toStrictEqual({ input: { data: {}, type: INPUT_TYPE.DEFAULT }, responses: [hello] });
    expect(consoleError).toHaveBeenCalledOnce();
  });

  it('keeps a null input, which means no change of input', () => {
    expect(parseServerResponses({ input: null, responses: [] })).toStrictEqual({ input: null, responses: [] });
  });

  it('ignores invalid buttons, keepWaiting and language, and keeps the responses', () => {
    const parsed = parseServerResponses({
      buttons: [{ payload: 'skills' }],
      keepWaiting: 'yes',
      language: 3,
      responses: [hello],
    });

    expect(parsed?.responses).toStrictEqual([hello]);
    expect(parsed?.buttons).toBeUndefined();
    expect(parsed?.keepWaiting).toBeUndefined();
    expect(parsed?.language).toBeUndefined();
    expect(consoleError).toHaveBeenCalledTimes(3);
  });

  it.each([null, undefined, 'text', [], {}, { responses: 'none' }])(
    'rejects %j, which has no list of responses',
    (payload) => {
      expect(parseServerResponses(payload)).toBeNull();
      expect(consoleError).toHaveBeenCalledOnce();
    },
  );
});

describe('parseStartResponse', () => {
  it('accepts the answer of /api/start with its history', () => {
    const answer = {
      ...ERROR_PAYLOAD,
      conversationId: 'conversation-1',
      responses: [SERVER_MESSAGES.USER_MESSAGE, SERVER_MESSAGES.USER_MESSAGE_WITHOUT_TYPE, SERVER_MESSAGES.FILE],
      userId: 'user-1',
    };

    expect(parseStartResponse(answer)).toStrictEqual(answer);
    expect(consoleError).not.toHaveBeenCalled();
  });

  it.each([{ en: 'Fictional developer\nAvailable', fr: 'Développeur fictif\nDisponible' }, 'Fictional developer'])(
    'accepts the headline %j',
    (headline) => {
      const answer = { conversationId: 'conversation-1', headline, responses: [], userId: 'user-1' };

      expect(parseStartResponse(answer)).toStrictEqual(answer);
      expect(consoleError).not.toHaveBeenCalled();
    },
  );

  it('ignores a headline without one of the languages, and keeps the conversation', () => {
    const answer = { conversationId: 'conversation-1', responses: [hello], userId: 'user-1' };
    const parsed = parseStartResponse({ ...answer, headline: { en: 'Fictional developer' } });

    expect(parsed).toStrictEqual({ ...answer, headline: undefined });
    expect(consoleError).toHaveBeenCalledOnce();
  });

  it.each([
    { conversationId: 'conversation-1', responses: [] },
    { responses: [], userId: 'user-1' },
    { conversationId: 1, responses: [], userId: 'user-1' },
  ])('rejects %j, which lacks an id', (answer) => {
    expect(parseStartResponse(answer)).toBeNull();
    expect(consoleError).toHaveBeenCalledOnce();
  });
});

describe('parseStreamChunk', () => {
  it('accepts a chunk of the stream', () => {
    const chunk = { content: 'Robin', isDone: false, messageId: 'm1' };
    expect(parseStreamChunk(chunk)).toStrictEqual(chunk);
  });

  it.each([null, {}, { content: 'Robin', isDone: 'no', messageId: 'm1' }, { content: 'Robin', isDone: true }])(
    'rejects %j',
    (chunk) => {
      expect(parseStreamChunk(chunk)).toBeNull();
      expect(consoleError).toHaveBeenCalledOnce();
    },
  );
});

describe('parseRetryDelay', () => {
  it('gives the delay of the server', () => {
    expect(parseRetryDelay({ 'retry-ms': 1000 })).toBe(1000);
    expect(parseRetryDelay({ 'retry-ms': 0 })).toBe(0);
  });

  it.each([null, {}, { 'retry-ms': '1000' }])('rejects %j', (payload) => {
    expect(parseRetryDelay(payload)).toBeNull();
    expect(consoleError).toHaveBeenCalledOnce();
  });
});
