/** The real logger: test/unit/setup.ts mocks it for the other tests. */
import { CloudWatchLogsClient } from '@aws-sdk/client-cloudwatch-logs';
import { inspect, stripVTControlCharacters } from 'node:util';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type * as LoggerModule from './logger.ts';

// the module reads the environment when it loads
beforeEach(() => {
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe('logger outside production', () => {
  it.each([
    [{}, 'INFO - started'],
    [{ userId: 'u1' }, 'INFO - User[u1]: started'],
    [{ conversationId: 'c1' }, 'INFO - Conversation[c1]: started'],
    [{ conversationId: 'c1', userId: 'u1' }, 'INFO - User[u1] Conversation[c1]: started'],
  ])('should name who the line is about when the context is %j', async (context, line) => {
    const { logInfo } = await vi.importActual<typeof LoggerModule>('./logger.ts');
    const info = vi.spyOn(console, 'info').mockReturnValue();

    logInfo(context, 'started');

    expect(info).toHaveBeenCalledWith(line);
  });

  it.each([
    ['a text', 'INFO - details\na text'],
    [3, 'INFO - details\n3'],
    [undefined, 'INFO - details\nundefined'],
    [null, 'INFO - details\nnull'],
    [{ a: { b: { c: { d: 1 } } } }, 'INFO - details\n{\n  a: { b: { c: { d: 1 } } }\n}'],
  ])('should write the detail %j on its own line', async (detail, expected) => {
    const { logInfo } = await vi.importActual<typeof LoggerModule>('./logger.ts');
    const info = vi.spyOn(console, 'info').mockReturnValue();

    logInfo({}, 'details', detail);

    expect(stripVTControlCharacters(String(info.mock.calls[0]?.[0]))).toBe(expected);
  });

  it('should write everything that an error holds when it is a detail', async () => {
    const { logError } = await vi.importActual<typeof LoggerModule>('./logger.ts');
    const consoleError = vi.spyOn(console, 'error').mockReturnValue();

    logError({}, 'failed', Object.assign(new Error('boom'), { code: 'E_TEST' }));

    expect(stripVTControlCharacters(String(consoleError.mock.calls[0]?.[0]))).toMatch(
      /^ERROR - failed\nError: boom\n\s+at .*logger\.test\.ts[\s\S]*code: 'E_TEST'/,
    );
  });

  it('should still write the message when a detail cannot be read', async () => {
    const { logInfo } = await vi.importActual<typeof LoggerModule>('./logger.ts');
    const info = vi.spyOn(console, 'info').mockReturnValue();
    const detail = { [inspect.custom]: vi.fn().mockThrow(new Error('unreadable')) };

    logInfo({}, 'started', detail);

    expect(info).toHaveBeenCalledWith('INFO - started\n[detail that cannot be read: Error: unreadable]');
  });
});

describe('logger in production', () => {
  beforeEach(() => {
    vi.stubEnv('ENVIRONMENT', 'PRODUCTION');
    vi.stubEnv('AWS_CLOUDWATCH_GROUP', 'test-group');
    vi.stubEnv('AWS_CLOUDWATCH_STREAM', 'test-stream');
    vi.useFakeTimers({ now: 1_700_000_000_000 });
  });

  it('should send the line to CloudWatch, without colors', async () => {
    const { logError } = await vi.importActual<typeof LoggerModule>('./logger.ts');
    const send = vi.spyOn(CloudWatchLogsClient.prototype, 'send').mockReturnValue();

    logError({ userId: 'u1' }, 'failed', { a: 1 });

    expect(send.mock.calls[0]?.[0].input).toStrictEqual({
      logEvents: [{ message: 'ERROR - User[u1]: failed\n{ a: 1 }', timestamp: 1_700_000_000_000 }],
      logGroupName: 'test-group',
      logStreamName: 'test-stream',
    });
  });

  it('should leave the console alone', async () => {
    const { logInfo } = await vi.importActual<typeof LoggerModule>('./logger.ts');
    vi.spyOn(CloudWatchLogsClient.prototype, 'send').mockReturnValue();
    const info = vi.spyOn(console, 'info').mockReturnValue();

    logInfo({}, 'started');

    expect(info).not.toHaveBeenCalled();
  });

  it('should also write to the console when the context asks for it', async () => {
    const { logInfo } = await vi.importActual<typeof LoggerModule>('./logger.ts');
    vi.spyOn(CloudWatchLogsClient.prototype, 'send').mockReturnValue();
    const info = vi.spyOn(console, 'info').mockReturnValue();

    logInfo({ withStdOut: true }, 'started');

    expect(info).toHaveBeenCalledWith('INFO - started');
  });

  it('should write the line to the console when CloudWatch fails', async () => {
    const { logInfo } = await vi.importActual<typeof LoggerModule>('./logger.ts');
    const failure = new Error('network down');
    vi.spyOn(CloudWatchLogsClient.prototype, 'send').mockRejectedValue(failure);
    const consoleError = vi.spyOn(console, 'error').mockReturnValue();

    logInfo({ userId: 'u1' }, 'started');

    await vi.waitFor(() => {
      expect(consoleError).toHaveBeenCalledWith('Error logging to CloudWatch:', 'INFO - User[u1]: started', failure);
    });
  });
});
