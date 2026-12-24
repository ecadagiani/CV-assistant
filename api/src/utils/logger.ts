import { CloudWatchLogsClient, PutLogEventsCommand } from '@aws-sdk/client-cloudwatch-logs';
import { inspect } from 'node:util';

import { AWS_CLOUDWATCH_GROUP, AWS_CLOUDWATCH_STREAM, IS_PRODUCTION } from '../config.ts';

/** A string, or a MongoDB ObjectId. */
type LogId = { toString: () => string } | string;

/** Who a log line is about, and where it goes. */
export type LogContext = {
  conversationId?: LogId | null | undefined;
  userId?: LogId | null | undefined;
  /** Also writes to the console in production, where the logs go to CloudWatch. */
  withStdOut?: boolean | undefined;
};

type LogEntry = { context: LogContext; details: unknown[]; level: 'ERROR' | 'INFO'; message: string };

const cloudWatch = IS_PRODUCTION ? new CloudWatchLogsClient({ region: 'eu-west-3' }) : undefined;

/** Logs a message, then one line per detail. */
export function logInfo(context: LogContext, message: string, ...details: unknown[]): void {
  void write({ context, details, level: 'INFO', message });
}

/** Logs an error like `logInfo`: a detail that is an Error comes with its stack. */
export function logError(context: LogContext, message: string, ...details: unknown[]): void {
  void write({ context, details, level: 'ERROR', message });
}

/** Never rejects, so nobody waits for it. */
async function write(entry: LogEntry): Promise<void> {
  if (!cloudWatch || entry.context.withStdOut) {
    const print = entry.level === 'ERROR' ? console.error : console.info;
    print(formatEntry(entry, { colors: true }));
  }
  if (!cloudWatch) return;

  const text = formatEntry(entry, { colors: false });
  const command = new PutLogEventsCommand({
    logEvents: [{ message: text, timestamp: Date.now() }],
    logGroupName: AWS_CLOUDWATCH_GROUP,
    logStreamName: AWS_CLOUDWATCH_STREAM,
  });
  try {
    await cloudWatch.send(command);
  } catch (error) {
    console.error('Error logging to CloudWatch:', text, error);
  }
}

function formatEntry({ context, details, level, message }: LogEntry, { colors }: { colors: boolean }): string {
  const lines = details.map((detail) => (typeof detail === 'string' ? detail : inspectSafely(detail, colors)));
  return [`${level} - ${formatSubject(context)}${message}`, ...lines].join('\n');
}

function formatSubject({ conversationId, userId }: LogContext): string {
  const user = userId ? `User[${String(userId)}]` : '';
  const conversation = conversationId ? `Conversation[${String(conversationId)}]` : '';
  const subject = `${user} ${conversation}`.trim();
  return subject && `${subject}: `;
}

function inspectSafely(value: unknown, colors: boolean): string {
  try {
    return inspect(value, { colors, depth: null });
  } catch (error) {
    // an object can have its own inspect function, and the process exits on an unhandled rejection
    return `[detail that cannot be read: ${String(error)}]`;
  }
}
