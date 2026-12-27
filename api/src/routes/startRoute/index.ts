import type { StartResponse } from '@cv-assistant/contract/payloads.ts';
import type { Request, Response } from 'express';

import { z } from 'zod';

import type { IpData } from '../../controllers/ipController.ts';

import { SUPPORTED_LANGUAGES } from '../../constants.ts';
import { isCountryBanned, isIpBanned } from '../../controllers/banController.ts';
import { findConversation, openConversation } from '../../controllers/conversationController.ts';
import { getIpData } from '../../controllers/ipController.ts';
import { formatConversationToFront } from '../../controllers/responsesController/sentResponses.ts';
import { rateLimiters } from '../../infra/rateLimiters.ts';
import { logError, logInfo } from '../../utils/logger.ts';
import { validObjectId } from '../../utils/objectId.ts';
import { getHeadline } from './headline.ts';

/** The StartRequest of the site. Anything unexpected in it counts as missing. */
const startRequestSchema = z
  .object({
    allConversations: z.boolean().optional().catch(undefined),
    conversationId: z.unknown().transform(validObjectId).optional(),
    language: z.enum(SUPPORTED_LANGUAGES).optional().catch(undefined),
    origin: z.string().optional().catch(undefined),
    userSecret: z.string().optional().catch(undefined),
  })
  .catch({});

/** POST /api/start: finds or creates the conversation of a visitor, and answers with the messages to show. */
export async function startRoute(req: Request, res: Response): Promise<Response> {
  const {
    allConversations = false,
    conversationId,
    language,
    origin = '',
    userSecret,
  } = startRequestSchema.parse(req.body);
  try {
    const { isAllowed } = await rateLimiters.startPerIp.request(req.ip ?? 'undefined');
    if (!isAllowed) return res.status(429).json('Too Many Requests');
    if (await isIpRefused(req.ip)) return res.status(403).json('Forbidden');

    const known = await findConversation({ allConversations, conversationId, userSecret });
    const location = known.conversation ? known.conversation.ip : await findLocation(req.ip);
    if (await isCountryBanned(location?.country)) return res.status(403).json('Forbidden');
    if (!language) return res.status(400).json('Missing language');

    const { conversation, user } = await openConversation({
      ...known,
      ip: req.ip,
      language,
      location,
      origin,
      userAgent: req.get('User-Agent'),
    });
    logInfo({ conversationId: conversation._id, userId: user._id }, 'start');

    const shown = (allConversations ? user.conversations : [conversation]).map(formatConversationToFront);
    return res.json({
      ...shown.at(-1),
      conversationId: String(conversation._id),
      headline: getHeadline(),
      responses: shown.flatMap(({ responses }) => responses),
      userSecret: user.secret,
    } satisfies StartResponse<Date | string>);
  } catch (error) {
    logError({ conversationId }, 'start route error', error);
    return res.status(500).json('Internal Server Error');
  }
}

/** A check that fails counts as a ban. */
async function isIpRefused(ip: string | undefined): Promise<boolean> {
  try {
    const isBanned = await isIpBanned(ip);
    if (isBanned) logInfo({}, `Banned IP detected - ${String(ip)}`);
    return isBanned;
  } catch (error) {
    logError({}, 'isIpBanned error', ip, error);
    return true;
  }
}

/** Undefined when the search fails, which does not stop the visitor. */
async function findLocation(ip: string | undefined): Promise<IpData | undefined> {
  try {
    return await getIpData(ip);
  } catch (error) {
    logError({}, 'start - getIpData error', error);
    return undefined;
  }
}
