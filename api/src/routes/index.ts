import type { NextFunction, Request, Response } from 'express';

import express from 'express';

import { cleanDb } from '../controllers/dbController/cleanDb/index.ts';
import { sendTestEmail } from '../controllers/emailController/index.ts';
import { logError } from '../utils/logger.ts';
import { requireBasicAuth } from './adminAuth.ts';
import { adminRouter } from './adminRoute/index.ts';
import { llmRouter } from './llmRoute/index.ts';
import { startRoute } from './startRoute/index.ts';

/** Every route under /api. */
export const apiRouter = express.Router();

apiRouter.get('/ping', (_req, res) => {
  res.send('pong');
});

apiRouter.get('/test_mail', requireBasicAuth, async (_req, res) => {
  await sendTestEmail();
  res.send({ message: 'success' });
});

apiRouter.post('/clean_db', requireBasicAuth, async (_req, res) => {
  const deletions = await cleanDb();
  res.send({ message: 'success', ...deletions });
});

apiRouter.post('/start', startRoute);
apiRouter.use('/llm', llmRouter);
apiRouter.use('/admin', adminRouter);

apiRouter.use(answerError);

/** Answers for the routes above when they throw. */
function answerError(error: Error, req: Request, res: Response, next: NextFunction): void {
  logError({ withStdOut: true }, `Route error: ${req.method} ${req.originalUrl}`, error);
  if (res.headersSent) {
    next(error);
    return;
  }
  res.status(500).send({ error: error.message, message: 'error' });
}
