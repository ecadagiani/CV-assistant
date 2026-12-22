import type { StartRequest } from '@cv-assistant/contract/payloads.ts';
import type { Request, Response } from 'express';

import _ from 'lodash';

import type { IpData } from '../../controllers/ipController/index.ts';
import type { PopulatedConversation } from '../../models/conversation/index.ts';

import { formatConversationToFront } from '../../controllers/formatController/index.ts';
import { getIpData, isCountryBanned, isIpBanned } from '../../controllers/ipController/index.ts';
import { getSetting } from '../../controllers/settingController/index.ts';
import rateLimiters from '../../infra/rateLimiters/index.ts';
import Conversation from '../../models/conversation/index.ts';
import User from '../../models/user/index.ts';
import { logError, logInfo } from '../../utils/logger/index.ts';
import { validObjectId } from '../../utils/objectId/index.ts';
import { getHeadline } from './headline.ts';

const USER_CONVERSATIONS = {
  path: 'conversations',
  populate: { options: { sort: { createdAt: -1 } }, path: 'messages' },
};

/** A user with every conversation and its messages loaded. */
function findUserWithConversations(userId: unknown) {
  return User.findById(userId).populate<{ conversations: PopulatedConversation[] }>(USER_CONVERSATIONS);
}

type UserWithConversations = NonNullable<Awaited<ReturnType<typeof findUserWithConversations>>>;
/** What the route reads of a conversation. */
type StartConversation = Pick<PopulatedConversation, '_id' | 'ip' | 'messages' | 'user'>;

/**
 * POST /api/start: finds or creates the user and the conversation of a visitor, and answers with the
 * messages to show.
 */
async function start(req: Request, res: Response): Promise<Response> {
  // The body as the client sends it: nothing checks its fields. Express 5 leaves it undefined for a request
  // without a JSON body
  const body = (req.body ?? {}) as Partial<StartRequest>;
  // an id that is not the string of an ObjectId is treated as absent: an object would act as a query operator
  const userId = validObjectId(body.userId);
  const conversationId = validObjectId(body.conversationId);
  try {
    let user: null | undefined | UserWithConversations;
    let conversation: null | StartConversation | undefined;
    let ipData: IpData | undefined;

    // RATE LIMIT PER IP
    try {
      await rateLimiters.startPerIp.consume(req);
    } catch (err) {
      if (err instanceof Error) {
        void logError({}, 'on consume startPerIp rateLimiter', req.ip, err);
      }
      return res.status(429).json('Too Many Requests');
    }

    // CHECK IF IP IS BANNED
    try {
      const isIpBan = await isIpBanned(req.ip);
      if (isIpBan) {
        void logInfo({ conversationId, userId }, `Banned IP detected - ${String(req.ip)}`);
        return res.status(403).json('Forbidden');
      }
    } catch (err) {
      void logError({}, 'isIpBanned error', req.ip, err);
      return res.status(403).json('Forbidden');
    }

    // FIND USER AND CONVERSATION
    // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing -- any falsy value means no
    const allConversations = body.allConversations || false;
    if (userId) {
      user = await findUserWithConversations(userId);
      if (conversationId && user) {
        conversation = await Conversation.findOneWithPopulate({ _id: conversationId, user: userId });
      } else if (user && allConversations) {
        conversation = _.last(user.conversations);
      }
    } else if (conversationId) {
      conversation = await Conversation.findByIdWithPopulate(conversationId);
      if (conversation) {
        user = await findUserWithConversations(conversation.user);
      }
    }

    // CHECK IF IP COUNTRY IS BANNED
    if (conversation) {
      const isCountryBan = await isCountryBanned(conversation.ip?.country);
      if (isCountryBan) {
        return res.status(403).json('Forbidden');
      }
    } else {
      try {
        ipData = await getIpData(req.ip);
        const isCountryBan = await isCountryBanned(ipData.country);
        if (isCountryBan) {
          return res.status(403).json('Forbidden');
        }
      } catch (err) {
        void logError({ conversationId, userId }, 'start - getIpData error', err);
        // do not return error, or block user
      }
    }

    // CHECK IF LANGUAGE IS PROVIDED
    if (!body.language) {
      return res.status(400).json('Missing language');
    }

    void logInfo({ conversationId, userId }, 'start');

    // CREATE USER
    if (!user) {
      // a new user has no conversation: its empty array is also the loaded one
      user = (await User.create({})) as unknown as UserWithConversations;
      void logInfo({ userId: user._id }, 'start - user created');
    }

    // CREATE CONVERSATION
    if (!conversation) {
      const ORIGIN_QUERY_MAX_LENGTH = await getSetting('ORIGIN_QUERY_MAX_LENGTH');
      const origin = typeof body.origin === 'string' ? body.origin : '';
      const created = await Conversation.create({
        ip: {
          address: req.ip,
          city: ipData?.city,
          country: ipData?.country,
          region: ipData?.region,
        },
        language: body.language,
        origin: origin.trim().slice(0, ORIGIN_QUERY_MAX_LENGTH),
        user: user._id,
        userAgent: req.get('User-Agent'),
      });

      // a new conversation has no message: its empty array is also the loaded one, and its user is not read
      conversation = created as unknown as StartConversation;
      // The document, not its id: an id pushed into the loaded array turns every conversation back into an id
      user.conversations.push(created as unknown as PopulatedConversation);
      await user.save();
      void logInfo({ conversationId: conversation._id, userId: user._id }, 'start - conversation created');
    }

    // send olds messages from all previous conversations
    if (allConversations && user.conversations.length > 0) {
      const conversations = user.conversations.map(formatConversationToFront);
      const { buttons, input } = _.last(conversations) ?? {};
      const responses = _.flatten(conversations.map((conv) => conv.responses));
      void logInfo({ conversationId: conversation._id, userId: user._id }, 'start - send all conversations');
      return res.json({
        buttons,
        conversationId: conversation._id,
        headline: getHeadline(),
        input,
        responses,
        userId: user._id,
      });
    }

    const { buttons, input, responses } = formatConversationToFront(conversation);
    void logInfo({ conversationId: conversation._id, userId: user._id }, 'start - send previous conversation');
    return res.json({
      buttons,
      conversationId: conversation._id,
      headline: getHeadline(),
      input,
      responses,
      userId: user._id,
    });
  } catch (error) {
    void logError({ conversationId, userId }, 'start route error', error);
    return res.status(500).json(String(error));
  }
}

export default start;
