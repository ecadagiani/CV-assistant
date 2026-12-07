import { CloudWatchLogsClient, PutLogEventsCommand } from '@aws-sdk/client-cloudwatch-logs';
import util from 'util';

import { AWS_CLOUDWATCH_GROUP, AWS_CLOUDWATCH_STREAM, IS_PRODUCTION } from '../../config/index.js';

let cloudwatchClient;
export const LEVELS = {
  ERROR: 'ERROR',
  INFO: 'INFO',
  WARN: 'WARN',
};

function parseObjectToLog(obj, { colors = true } = {}) {
  try {
    if (obj instanceof Error) {
      try {
        return util.inspect(
          {
            message: obj.message,
            name: obj.name,
            stack: obj.stack,
            ...obj,
          },
          { colors, depth: null, showHidden: false },
        );
      } catch (err) {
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
  } catch (err) {
    return obj.toString();
  }
}

function generateLogEntry(
  { colors = true, conversationId = null, level = LEVELS.INFO, userId = null },
  message,
  ...rest
) {
  let logMessage = '';
  if (userId && conversationId) {
    logMessage = `${level} - User[${userId}] Conversation[${conversationId}]: ${message}`;
  } else if (userId) {
    logMessage = `${level} - User[${userId}]: ${message}`;
  } else {
    logMessage = `${level} - ${message}`;
  }

  const parsedRest = (rest || []).map((item) => {
    try {
      if (typeof item === 'object') {
        return parseObjectToLog(item, { colors });
      }
      if (item === undefined) {
        return 'undefined';
      }
      if (item === null) {
        return 'null';
      }
      return item.toString();
    } catch (error) {
      return `[Error parsing log item: ${error.message}]`;
    }
  });
  if (parsedRest.length > 0) logMessage = `${logMessage}\n${parsedRest.join('\n')}`;

  return logMessage;
}

export async function log(
  { conversationId = null, level = LEVELS.INFO, userId = null, withStdOut = false },
  message,
  ...rest
) {
  if (IS_PRODUCTION && !cloudwatchClient) {
    cloudwatchClient = new CloudWatchLogsClient({
      region: 'eu-west-3',
    });
  }

  if (IS_PRODUCTION) {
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
    cloudwatchClient.send(command).catch((err) => {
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
    const loggingFunc =
      { [LEVELS.ERROR]: console.error, [LEVELS.INFO]: console.info, [LEVELS.WARN]: console.warn }[level] ||
      console.info;
    loggingFunc(
      generateLogEntry(
        {
          color: true,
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

export async function logInfo(config, message, ...rest) {
  return log({ ...config, level: LEVELS.INFO }, message, ...rest);
}

export async function logWarn(config, message, ...rest) {
  return log({ ...config, level: LEVELS.WARN }, message, ...rest);
}

export async function logError(config, message, ...rest) {
  return log({ ...config, level: LEVELS.ERROR }, message, ...rest);
}
