import type { RateLimiterRes } from 'rate-limiter-flexible';

import { RateLimiterMemory } from 'rate-limiter-flexible';

import { logInfo } from '../../utils/logger/index.ts';

/** A user document, of which the limiters only read the id. */
interface WithId {
  _id: { toString: () => string };
}

/** What RateLimiterReplyPerUser rejects with when the user is over the limit. */
export type ReplyLimitRejection = {
  /** True for the message that triggers the block, false for those sent during the block. */
  isFirstBlock: boolean;
} & RateLimiterRes;

class RateLimiterSocketConnectionPerIp {
  // 10 connections per second per IP, with no block
  readonly rateLimiter = new RateLimiterMemory({
    blockDuration: 0,
    duration: 1,
    keyPrefix: 'socketConnectionPerIp',
    points: 10,
  });

  async consume(socket: { handshake: { address: string } }): Promise<RateLimiterRes> {
    return this.rateLimiter.consume(socket.handshake.address);
  }
}
class RateLimiterStartPerIp {
  // 3 connections per second per IP, with 5 seconds block
  readonly rateLimiter = new RateLimiterMemory({
    blockDuration: 5,
    duration: 1,
    keyPrefix: 'StartPerIp',
    points: 3,
  });

  async consume(request: { ip?: string | undefined }): Promise<RateLimiterRes> {
    // the requests without an IP share one key
    return this.rateLimiter.consume(request.ip ?? 'undefined');
  }
}

class RateLimiterReplyPerUser {
  // 2 message per 4 seconds per user, with 5 seconds block
  readonly rateLimiter = new RateLimiterMemory({
    blockDuration: 5,
    duration: 4,
    keyPrefix: 'replyPerUser',
    points: 3,
  });

  /** @throws {ReplyLimitRejection} When the user is over the limit. */
  async consume(user: WithId): Promise<RateLimiterRes> {
    try {
      return await this.rateLimiter.consume(user._id.toString());
    } catch (err) {
      if (err instanceof Error) throw err;
      // the library rejects with a RateLimiterRes when the limit is reached, and with an Error otherwise
      const rejection = err as ReplyLimitRejection;
      rejection.isFirstBlock = rejection.consumedPoints === this.rateLimiter.points + 1;
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- rethrown as the library rejected it: the callers tell it from an Error
      throw rejection;
    }
  }
}

class RateLimiterOneReplyAtTimePerUser {
  // 1 message per 6 seconds per user, with 6 seconds block. But reward at response
  readonly rateLimiter = new RateLimiterMemory({
    blockDuration: 6,
    duration: 6,
    keyPrefix: 'oneReplyAtTimePerUser',
    points: 1,
  });

  async consume(user: WithId): Promise<RateLimiterRes> {
    return this.rateLimiter.consume(user._id.toString());
  }

  async reward(user: WithId): Promise<RateLimiterRes> {
    return this.rateLimiter.reward(user._id.toString(), 1);
  }
}

class RateLimiterSimpleContactPerUser {
  readonly rateLimiter = new RateLimiterMemory({
    blockDuration: 0, // do not block user for sending too many emails
    duration: 30, // per 20 seconds
    keyPrefix: 'UserSimpleContact',
    points: 1, // 1 contact
  });

  async consume(user: WithId): Promise<RateLimiterRes> {
    return this.rateLimiter.consume(user._id.toString());
  }

  async reward(user: WithId): Promise<RateLimiterRes> {
    return this.rateLimiter.reward(user._id.toString(), 1);
  }
}

class RateLimiterSendEmail {
  readonly rateLimiter = new RateLimiterMemory({
    blockDuration: 0, // do not block
    duration: 1, // per 1 second
    keyPrefix: 'sendEmail',
    points: 5, // 5 emails
  });

  async consume(): Promise<RateLimiterRes> {
    return this.rateLimiter.consume('sendEmail');
  }
}

void logInfo({}, 'Creating rate limiters');

const rateLimiters = {
  oneReplyAtTimePerUser: new RateLimiterOneReplyAtTimePerUser(),
  replyPerUser: new RateLimiterReplyPerUser(),
  sendEmail: new RateLimiterSendEmail(),
  simpleContactPerUser: new RateLimiterSimpleContactPerUser(),
  socketConnectionPerIp: new RateLimiterSocketConnectionPerIp(),
  startPerIp: new RateLimiterStartPerIp(),
};

export default rateLimiters;
