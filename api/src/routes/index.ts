import express from 'express';

import { cleanDb } from '../controllers/dbController/cleanDb/index.ts';
import { testMail } from '../controllers/emailController/index.ts';
import { adminRouter } from './adminRoute/index.ts';
import { llmRouter } from './llmRoute/index.ts';
import { adminAuth, errorMessage } from './shared.ts';
import { startRoute } from './startRoute/index.ts';

export const apiRouter = express.Router();

apiRouter.get('/ping', (_req, res) => {
  res.send('pong');
});

apiRouter.get('/test_mail', adminAuth(), async (_req, res) => {
  try {
    await testMail();
    res.send({
      message: 'success',
    });
  } catch (e) {
    res.status(500).send({
      error: errorMessage(e),
      message: 'error',
    });
  }
});

apiRouter.post('/clean_db', adminAuth(), async (_req, res) => {
  try {
    const {
      dataSizeGB,
      deletedConversations,
      deletedLlmLimiter,
      deletedMessages,
      deletedUsers,
      removedDanglingCacheMessageIds,
      removedDanglingConversationIds,
      removedDanglingMessageIds,
    } = await cleanDb();
    res.send({
      dataSizeGB,
      deletedConversations,
      deletedLlmLimiter,
      deletedMessages,
      deletedUsers,
      message: 'success',
      removedDanglingCacheMessageIds,
      removedDanglingConversationIds,
      removedDanglingMessageIds,
    });
  } catch (e) {
    res.status(500).send({
      error: errorMessage(e),
      message: 'error',
    });
  }
});

apiRouter.post('/start', startRoute);

apiRouter.use('/llm', llmRouter);

apiRouter.use('/admin', adminRouter);
