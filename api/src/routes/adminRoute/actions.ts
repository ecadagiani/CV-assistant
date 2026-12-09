import type { AdminMeta, AdminNearestResponse, AdminStats, AdminWriteError } from '@cv-assistant/contract/admin.ts';
import type { Request, Response } from 'express';

import express from 'express';
import _ from 'lodash';

import { FRONT_URL } from '../../config/index.ts';
import { runInBackground } from '../../controllers/adminController/background/index.ts';
import { declaredFilters } from '../../controllers/adminController/requestSchemas/index.ts';
import { ADMIN_RESOURCES } from '../../controllers/adminController/resources/index.ts';
import { getStats } from '../../controllers/dbController/stats/index.ts';
import { reindexEmbeddings } from '../../controllers/llmController/reindex/index.ts';
import {
  getNearestSemanticCache,
  reEmbedAllSemanticCache,
} from '../../controllers/llmController/semanticCache/index.ts';
import SemanticCacheModel from '../../models/semanticCache/index.ts';
import { idOf, sendNotFound } from './resourceRouter/params.ts';

// the cache itself comes back first: one more than the 5 nearest shown
const NEAREST_COUNT = 6;

/** GET /api/admin/semantic-caches/:id/nearest: the caches closest to its question, the cache left out. */
async function nearest(req: Request, res: Response): Promise<void> {
  const id = idOf(req, res);
  if (!id) return;
  const semanticCache = await SemanticCacheModel.findById(id, { question: 1 }).lean();
  if (!semanticCache) {
    sendNotFound(res);
    return;
  }
  if (typeof semanticCache.question !== 'string') {
    res.status(400).json({ error: 'The semantic cache has no question' } satisfies AdminWriteError);
    return;
  }
  const result = await getNearestSemanticCache(semanticCache.question, NEAREST_COUNT);
  const items = result.nearest
    .filter((cache) => cache._id.toString() !== id)
    // Redis returns the score as a string: sorted as a number, `1e-5` comes first
    .map((cache) => ({ _id: cache._id.toString(), question: cache.question ?? '', score: Number(cache.score) }));
  res.json({ nearest: _.sortBy(items, 'score'), totalTokens: result.totalTokens } satisfies AdminNearestResponse);
}

/** The fixed routes of the admin: mounted before the generic `/:resource` routes. */
const actionsRouter = express.Router();

actionsRouter.get('/meta', (_req, res) => {
  res.json({
    defaultSorts: _.mapValues(ADMIN_RESOURCES, (resource) => resource.defaultSort),
    filters: _.mapValues(ADMIN_RESOURCES, declaredFilters),
    frontUrl: FRONT_URL,
  } satisfies AdminMeta);
});

actionsRouter.get('/stats', async (_req, res) => {
  res.json((await getStats()) satisfies AdminStats);
});

// embeds every knowledge and semantic cache question again with the current model: costs money
actionsRouter.post('/knowledges/reindex', (_req, res) => {
  runInBackground('Reindexing the embeddings', reindexEmbeddings);
  res.status(202).end();
});

actionsRouter.post('/semantic-caches/re-embed', (_req, res) => {
  runInBackground('Re-embedding the semantic caches', reEmbedAllSemanticCache);
  res.status(202).end();
});

actionsRouter.get('/semantic-caches/:id/nearest', nearest);

export default actionsRouter;
