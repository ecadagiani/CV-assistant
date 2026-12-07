import { CloudWatchLogsClient, PutLogEventsCommand } from '@aws-sdk/client-cloudwatch-logs';
import util from 'util';

import { AWS_CLOUDWATCH_GROUP, AWS_CLOUDWATCH_STREAM, IS_PRODUCTION } from '../../config/index.ts';

let cloudwatchClient: CloudWatchLogsClient | undefined;
export const LEVELS = {
  ERROR: 'ERROR',
  INFO: 'INFO',
  WARN: 'WARN',
} as const;
type Level = (typeof LEVELS)[keyof typeof LEVELS];

/** An id as the callers have it: a string, or a MongoDB ObjectId. */
type LogId = { toString: () => string } | string;

/** Who a log line is about, and where it goes. */
export interface LogContext {
  conversationId?: LogId | null | undefined;
  userId?: LogId | null | undefined;
  /** Also writes to the console in production, where the logs go to CloudWatch. */
  withStdOut?: boolean | undefined;
}

interface LogOptions extends LogContext {
  level?: Level | undefined;
}

function parseObjectToLog(obj: null | object, { colors = true } = {}): string {
  try {
    if (obj instanceof Error) {
      try {
        // the own properties of the error (a code, a status) come after, and win over the three above
        return util.inspect(Object.assign({ message: obj.message, name: obj.name, stack: obj.stack }, obj), {
          colors,
          depth: null,
          showHidden: false,
        });
      } catch {
        return util.inspect(
          {
            message: obj.message,
            name: obj.name,
            stack: obj.stack,
          },
          { colors, depth: null, showHidden: false },
        );
      }
    }
    return util.inspect(obj, { colors, depth: null, showHidden: false });
  } catch {
    // eslint-disable-next-line @typescript-eslint/no-base-to-string -- the last resort, for an object that util.inspect cannot read
    return String(obj);
  }
}

function generateLogEntry(
  {
    colors = true,
    conversationId = null,
    level = LEVELS.INFO,
    userId = null,
  }: { colors?: boolean | undefined } & LogOptions,
  message: string,
  ...rest: unknown[]
): string {
  let logMessage = '';
  if (userId && conversationId) {
    logMessage = `${level} - User[${String(userId)}] Conversation[${String(conversationId)}]: ${message}`;
  } else if (userId) {
    logMessage = `${level} - User[${String(userId)}]: ${message}`;
  } else {
    logMessage = `${level} - ${message}`;
  }

  const parsedRest = rest.map((item) => {
    try {
      if (typeof item === 'object') {
        return parseObjectToLog(item, { colors });
      }
      // eslint-disable-next-line @typescript-eslint/no-base-to-string -- not an object here: a primitive, or a function
      return String(item);
    } catch (error) {
      return `[Error parsing log item: ${error instanceof Error ? error.message : String(error)}]`;
    }
  });
  if (parsedRest.length > 0) logMessage = `${logMessage}\n${parsedRest.join('\n')}`;

  return logMessage;
}

// eslint-disable-next-line @typescript-eslint/require-await -- async so that the callers can await or chain it, as before
export async function log(
  { conversationId = null, level = LEVELS.INFO, userId = null, withStdOut = false }: LogOptions,
  message: string,
  ...rest: unknown[]
): Promise<void> {
  if (IS_PRODUCTION && !cloudwatchClient) {
    cloudwatchClient = new CloudWatchLogsClient({
      region: 'eu-west-3',
    });
  }

  if (IS_PRODUCTION && cloudwatchClient) {
    const command = new PutLogEventsCommand({
      logEvents: [
        {
          message: generateLogEntry(
            {
              colors: false,
              conversationId,
              level,
              userId,
            },
            message,
            ...rest,
          ),
          timestamp: Date.now(),
        },
      ],
      logGroupName: AWS_CLOUDWATCH_GROUP,
      logStreamName: AWS_CLOUDWATCH_STREAM,
    });
    cloudwatchClient.send(command).catch((err: unknown) => {
      console.error(
        'Error logging to Cloudwatch:',
        {
          conversationId,
          level,
          message,
          rest,
          userId,
        },
        err,
      );
    });
  }

  if (!IS_PRODUCTION || withStdOut) {
    const loggingFunc = { [LEVELS.ERROR]: console.error, [LEVELS.INFO]: console.info, [LEVELS.WARN]: console.warn }[
      level
    ];
    loggingFunc(
      generateLogEntry(
        {
          colors: true,
          conversationId,
          level,
          userId,
        },
        message,
        ...rest,
      ),
    );
  }
}

export default log;

export async function logInfo(config: LogContext, message: string, ...rest: unknown[]): Promise<void> {
  return log({ ...config, level: LEVELS.INFO }, message, ...rest);
}

export async function logWarn(config: LogContext, message: string, ...rest: unknown[]): Promise<void> {
  return log({ ...config, level: LEVELS.WARN }, message, ...rest);
}

export async function logError(config: LogContext, message: string, ...rest: unknown[]): Promise<void> {
  return log({ ...config, level: LEVELS.ERROR }, message, ...rest);
}
