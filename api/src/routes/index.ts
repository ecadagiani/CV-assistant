import express from 'express';

import { cleanDb } from '../controllers/dbController/cleanDb/index.ts';
import { testMail } from '../controllers/emailController/index.ts';
import adminRouter from './adminRoute/index.ts';
import routerLLM from './llmRoute/index.ts';
import { adminAuth, errorMessage } from './shared/index.ts';
import start from './startRoute/index.ts';

const router = express.Router();

router.get('/ping', (_req, res) => {
  res.send('pong');
});

router.get('/test_mail', adminAuth(), async (_req, res) => {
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

router.post('/clean_db', adminAuth(), async (_req, res) => {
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

router.post('/start', start);

router.use('/llm', routerLLM);

router.use('/admin', adminRouter);

export default router;
