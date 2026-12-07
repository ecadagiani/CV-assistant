import express from 'express';
import basicAuth from 'express-basic-auth';

import { ADMIN_PASSWORD, ADMIN_USER } from '../config/index.js';
import { cleanDb } from '../controllers/dbController/cleanDb/index.js';
import { testMail } from '../controllers/emailController/index.js';
import routerLLM from '../route/llmRoute/index.js';
import start from '../route/startRoute/index.js';

const router = express.Router();

router.get('/ping', (req, res) => {
  res.send('pong');
});

router.get(
  '/test_mail',
  basicAuth({
    users: { [ADMIN_USER]: ADMIN_PASSWORD },
  }),
  async (req, res) => {
    try {
      await testMail();
      res.send({
        message: 'success',
      });
    } catch (e) {
      res.status(500).send({
        error: e.message,
        message: 'error',
      });
    }
  },
);

router.post(
  '/clean_db',
  basicAuth({
    users: { [ADMIN_USER]: ADMIN_PASSWORD },
  }),
  async (req, res) => {
    try {
      const { dataSizeGB, deletedConversations, deletedLlmLimiter, deletedMessages, deletedUsers } = await cleanDb();
      res.send({
        dataSizeGB,
        deletedConversations,
        deletedLlmLimiter,
        deletedMessages,
        deletedUsers,
        message: 'success',
      });
    } catch (e) {
      res.status(500).send({
        error: e.message,
        message: 'error',
      });
    }
  },
);

router.post('/start', start);

router.use('/llm', routerLLM);

export default router;
