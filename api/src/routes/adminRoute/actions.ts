import type { AdminMeta, AdminNearestResponse } from '@cv-assistant/contract/admin.ts';
import type { Request, Response } from 'express';

import express from 'express';
import _ from 'lodash';

import { FRONT_URL } from '../../config.ts';
import { ADMIN_COLLECTIONS } from '../../controllers/adminController/collections/index.ts';
import { getFilterTypes } from '../../controllers/adminController/requestSchemas/listQuery.ts';
import { getStats } from '../../controllers/dbController/stats/index.ts';
import { reindexEmbeddings } from '../../controllers/llmController/reindex.ts';
import { getNearestSemanticCaches, reEmbedAllSemanticCache } from '../../controllers/llmController/semanticCache.ts';
import { SemanticCacheModel } from '../../models/semanticCache.ts';
import { runInBackground } from '../../utils/background.ts';
import { getIdOr400 } from './collectionRouter/params.ts';
import { sendError, sendNotFound } from './errors.ts';

/** The routes of the admin that are not the generic ones of a collection. */
export const actionsRouter = express.Router();

actionsRouter.get('/meta', (_req, res) => {
  res.json({
    defaultSorts: _.mapValues(ADMIN_COLLECTIONS, (collection) => collection.defaultSort),
    filters: _.mapValues(ADMIN_COLLECTIONS, getFilterTypes),
    frontUrl: FRONT_URL,
  } satisfies AdminMeta);
});

actionsRouter.get('/stats', async (_req, res) => {
  res.json(await getStats());
});

// the two routes below cost money: every text is embedded again
actionsRouter.post('/knowledges/reindex', (_req, res) => {
  runInBackground('Reindexing the embeddings', reindexEmbeddings);
  res.status(202).end();
});

actionsRouter.post('/semantic-caches/re-embed', (_req, res) => {
  runInBackground('Re-embedding the semantic caches', reEmbedAllSemanticCache);
  res.status(202).end();
});

actionsRouter.get('/semantic-caches/:id/nearest', listNearestCaches);

/** Lists the 5 caches whose questions are the closest to the one of this cache. */
async function listNearestCaches(req: Request, res: Response): Promise<void> {
  const id = getIdOr400(req, res);
  if (!id) return;
  const semanticCache = await SemanticCacheModel.findById(id, { question: 1 }).lean();
  if (!semanticCache) {
    sendNotFound(res);
    return;
  }
  if (!semanticCache.question) {
    sendError(res, 400, 'The semantic cache has no question');
    return;
  }
  // one more than the 5 to show: the closest is the cache itself
  const { nearest, totalTokens } = await getNearestSemanticCaches(semanticCache.question, 6);
  const others = nearest.filter((cache) => cache._id.toString() !== id);
  res.json({
    nearest: others.map(({ _id, distance, question }) => ({ _id: _id.toString(), distance, question: question ?? '' })),
    totalTokens,
  } satisfies AdminNearestResponse);
}
