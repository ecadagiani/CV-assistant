import _ from 'lodash';

import { formatConversationToFront } from '../../controllers/formatController/index.js';
import { getIpData, isCountryBanned, isIpBanned } from '../../controllers/ipController/index.js';
import { getSetting } from '../../controllers/settingController/index.js';
import rateLimiters from '../../infra/rateLimiters/index.ts';
import Conversation from '../../models/conversation/index.ts';
import User from '../../models/user/index.ts';
import { logError, logInfo } from '../../utils/logger/index.ts';

async function start(req, res) {
  try {
    let user;
    let conversation;
    let ipData;

    // RATE LIMIT PER IP
    try {
      await rateLimiters.startPerIp.consume(req);
    } catch (err) {
      if (err instanceof Error) {
        logError({}, 'on consume startPerIp rateLimiter', req.ip, err);
      }
      return res.status(429).json('Too Many Requests');
    }

    // CHECK IF IP IS BANNED
    try {
      const isIpBan = await isIpBanned(req.ip);
      if (isIpBan) {
        logInfo(
          { conversationId: req.body?.conversationId, userId: req.body?.userId },
          `Banned IP detected - ${req.ip}`,
        );
        return res.status(403).json('Forbidden');
      }
    } catch (err) {
      logError({}, 'isIpBanned error', req.ip, err);
      return res.status(403).json('Forbidden');
    }

    // FIND USER AND CONVERSATION
    const userId = req.body?.userId;
    const conversationId = req.body?.conversationId;
    const allConversations = req.body?.allConversations || false;
    if (userId) {
      user = await User.findById(req.body.userId).populate({
        path: 'conversations',
        populate: { options: { sort: { createdAt: -1 } }, path: 'messages' },
      });
      if (conversationId && user) {
        conversation = await Conversation.findOneWithPopulate({ _id: conversationId, user: userId });
      } else if (user && allConversations) {
        conversation = _.last(user.conversations);
      }
    } else if (conversationId) {
      conversation = await Conversation.findByIdWithPopulate(req.body.conversationId);
      if (conversation) {
        user = await User.findById(conversation.user).populate({
          path: 'conversations',
          populate: { options: { sort: { createdAt: -1 } }, path: 'messages' },
        });
      }
    }

    // CHECK IF IP COUNTRY IS BANNED
    if (conversation) {
      const isCountryBan = await isCountryBanned(conversation?.ip?.country);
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
        logError(
          { conversationId: req.body?.conversationId, userId: req.body?.userId },
          'start - getIpData error',
          err,
        );
        // do not return error, or block user
      }
    }

    // CHECK IF LANGUAGE IS PROVIDED
    if (!req.body?.language) {
      return res.status(400).json('Missing language');
    }

    logInfo({ conversationId: req.body.conversationId, userId: req.body.userId }, 'start');

    // CREATE USER
    if (!user) {
      user = await User.create({});
      logInfo({ userId: user._id }, 'start - user created');
    }

    // CREATE CONVERSATION
    if (!conversation) {
      const ORIGIN_QUERY_MAX_LENGTH = await getSetting('ORIGIN_QUERY_MAX_LENGTH');
      const origin = typeof req.body.origin === 'string' ? req.body.origin : '';
      conversation = await Conversation.create({
        ip: {
          address: req.ip,
          city: ipData?.city,
          country: ipData?.country,
          region: ipData?.region,
        },
        language: req.body.language,
        origin: origin.trim().slice(0, ORIGIN_QUERY_MAX_LENGTH),
        user: user._id,
        userAgent: req.get('User-Agent'),
      });

      user.conversations.push(conversation._id);
      await user.save();
      logInfo({ conversationId: conversation._id, userId: user._id }, 'start - conversation created');
    }

    // send olds messages from all previous conversations
    if (allConversations && user.conversations.length > 0) {
      const conversations = user.conversations.map(formatConversationToFront);
      const { buttons, input } = _.last(conversations);
      const responses = _.flatten(conversations.map((conv) => conv.responses));
      logInfo({ conversationId: conversation._id, userId: user._id }, 'start - send all conversations');
      return res.json({
        buttons,
        conversationId: conversation._id,
        input,
        responses,
        userId: user._id,
      });
    }

    const { buttons, input, responses } = formatConversationToFront(conversation);
    logInfo({ conversationId: conversation._id, userId: user._id }, 'start - send previous conversation');
    return res.json({
      buttons,
      conversationId: conversation._id,
      input,
      responses,
      userId: user._id,
    });
  } catch (error) {
    logError({ conversationId: req.body.conversationId, userId: req.body.userId }, 'start route error', error);
    return res.status(500).json(error.toString());
  }
}

export default start;
