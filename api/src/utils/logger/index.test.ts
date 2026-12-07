/**
 * The real logger (test/unit/setup.ts mocks it for the other tests): console outside production,
 * CloudWatch in production, with the console too when withStdOut is set.
 */
import { stripVTControlCharacters } from 'node:util';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type * as LoggerModule from './index.js';

type Logger = typeof LoggerModule;

const { CloudWatchLogsClient, PutLogEventsCommand, send } = vi.hoisted(() => {
  const sendMock = vi.fn();
  return {
    CloudWatchLogsClient: vi.fn(
      class {
        send = sendMock;
      },
    ),
    PutLogEventsCommand: vi.fn(
      class {
        input: unknown;
        constructor(input: unknown) {
          this.input = input;
        }
      },
    ),
    send: sendMock,
  };
});

vi.mock('@aws-sdk/client-cloudwatch-logs', () => ({ CloudWatchLogsClient, PutLogEventsCommand }));

async function loadLogger(environment: string): Promise<Logger> {
  vi.stubEnv('ENVIRONMENT', environment);
  vi.stubEnv('AWS_CLOUDWATCH_GROUP', 'test-group');
  vi.stubEnv('AWS_CLOUDWATCH_STREAM', 'test-stream');
  vi.resetModules();
  return vi.importActual<Logger>('./index.js');
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('logger outside production', () => {
  it('prefixes the level, the user and the conversation', async () => {
    const { logInfo } = await loadLogger('TEST');
    const info = vi.spyOn(console, 'info').mockReturnValue();

    await logInfo({}, 'no context');
    await logInfo({ userId: 'u1' }, 'user only');
    await logInfo({ conversationId: 'c1', userId: 'u1' }, 'both');
    await logInfo({ conversationId: 'c1' }, 'conversation without user');

    expect(info.mock.calls).toStrictEqual([
      ['INFO - no context'],
      ['INFO - User[u1]: user only'],
      ['INFO - User[u1] Conversation[c1]: both'],
      ['INFO - conversation without user'],
    ]);
    expect(CloudWatchLogsClient).not.toHaveBeenCalled();
  });

  it('writes each level to its console function', async () => {
    const { log, logError, logWarn } = await loadLogger('TEST');
    const error = vi.spyOn(console, 'error').mockReturnValue();
    const warn = vi.spyOn(console, 'warn').mockReturnValue();
    const info = vi.spyOn(console, 'info').mockReturnValue();

    await logError({}, 'e');
    await logWarn({}, 'w');
    await log({ level: 'UNKNOWN' }, 'u');

    expect(error).toHaveBeenCalledWith('ERROR - e');
    expect(warn).toHaveBeenCalledWith('WARN - w');
    expect(info).toHaveBeenCalledWith('UNKNOWN - u');
  });

  it('adds one line per extra argument, inspecting objects and errors', async () => {
    const { logInfo } = await loadLogger('TEST');
    const info = vi.spyOn(console, 'info').mockReturnValue();
    const error = Object.assign(new Error('boom'), { code: 'E_TEST' });

    await logInfo({}, 'message', 'text', 3, undefined, null, { a: 1 }, error);

    const output = String(info.mock.calls[0]?.[0]);
    const lines = stripVTControlCharacters(output).split('\n');
    expect(lines.slice(0, 6)).toStrictEqual(['INFO - message', 'text', '3', 'undefined', 'null', '{ a: 1 }']);
    // typeof null is 'object': null goes through the colored util.inspect, never through its own branch
    expect(output).toContain('\u001b[1mnull\u001b[22m');
    const errorDump = lines.slice(6).join('\n');
    expect(errorDump).toContain('boom');
    expect(errorDump).toContain('E_TEST');
    expect(errorDump).toContain('logger/index.test.ts'); // the stack
  });
});

describe('logger in production', () => {
  it('sends the entry, without colors, to CloudWatch only', async () => {
    send.mockResolvedValue({});
    const { logError } = await loadLogger('PRODUCTION');
    const consoleError = vi.spyOn(console, 'error').mockReturnValue();

    await logError({ userId: 'u1' }, 'failed', { a: 1 });

    expect(CloudWatchLogsClient).toHaveBeenCalledWith({ region: 'eu-west-3' });
    expect(PutLogEventsCommand).toHaveBeenCalledWith({
      logEvents: [{ message: 'ERROR - User[u1]: failed\n{ a: 1 }', timestamp: expect.any(Number) as number }],
      logGroupName: 'test-group',
      logStreamName: 'test-stream',
    });
    expect(send).toHaveBeenCalledOnce();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('creates the CloudWatch client once', async () => {
    send.mockResolvedValue({});
    const { logInfo } = await loadLogger('PRODUCTION');

    await logInfo({}, 'one');
    await logInfo({}, 'two');

    expect(CloudWatchLogsClient).toHaveBeenCalledOnce();
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('writes to the console too with withStdOut', async () => {
    send.mockResolvedValue({});
    const { logInfo } = await loadLogger('PRODUCTION');
    const info = vi.spyOn(console, 'info').mockReturnValue();

    await logInfo({ withStdOut: true }, 'started');

    expect(info).toHaveBeenCalledWith('INFO - started');
  });

  it('reports a failed CloudWatch call on the console instead of throwing', async () => {
    const failure = new Error('network down');
    send.mockRejectedValue(failure);
    const { logInfo } = await loadLogger('PRODUCTION');
    const consoleError = vi.spyOn(console, 'error').mockReturnValue();

    await logInfo({}, 'lost');

    await vi.waitFor(() => {
      expect(consoleError).toHaveBeenCalledWith(
        'Error logging to Cloudwatch:',
        expect.objectContaining({ level: 'INFO', message: 'lost' }),
        failure,
      );
    });
  });
});
