import express from 'express';
import basicAuth from 'express-basic-auth';

import { ADMIN_PASSWORD, ADMIN_USER } from '../../config/index.ts';
import {
  createPrompt,
  getKnowledges,
  getLlmResponse,
  populateKnowledgeBase,
} from '../../controllers/llmController/index.ts';
import { getSettings } from '../../controllers/settingController/index.ts';
import { logError } from '../../utils/logger/index.ts';

const routerLLM = express.Router();

routerLLM.post(
  '/populate_knowledges',
  basicAuth({
    users: { [ADMIN_USER]: ADMIN_PASSWORD },
  }),
  async (req, res) => {
    try {
      const knowledges = req.body?.knowledges;

      if (!knowledges || !Array.isArray(knowledges) || knowledges.length === 0) {
        res.status(400).send({
          error: 'Invalid knowledges',
          message: 'error',
        });
        return;
      }
      for (let i = 0; i < knowledges.length; i++) {
        const knowledge = knowledges[i];
        if (!knowledge.key || !knowledge.text) {
          res.status(400).send({
            error: `Invalid knowledge, at index: ${i}`,
            message: 'error',
          });
          return;
        }
      }

      const updateIfTextChanged = req.body?.updateIfTextChanged || false;
      const forceEmbedding = req.body?.forceEmbedding || false;
      const result = await populateKnowledgeBase(knowledges, { forceEmbedding, updateIfTextChanged });

      res.send({
        message: 'success',
        result,
      });
    } catch (e) {
      logError({ withStdOut: true }, 'llm_populate_knowledges error:', e);
      res.status(500).send({
        error: e.message,
        message: 'error',
      });
    }
  },
);

routerLLM.get(
  '/response',
  basicAuth({
    users: { [ADMIN_USER]: ADMIN_PASSWORD },
  }),
  async (req, res) => {
    const { LLM_KNOWLEDGE_COUNT, LLM_PROMPT, LLM_SLIM_MODEL } = await getSettings(
      'LLM_SLIM_MODEL',
      'LLM_KNOWLEDGE_COUNT',
      'LLM_PROMPT',
    );

    try {
      // get query text
      const question = req.query?.question;
      const knowledgeCount = Number(req.query?.knowledgeCount || LLM_KNOWLEDGE_COUNT);
      const promptTemplate = req.query?.prompt || LLM_PROMPT;
      const model = req.query?.model || LLM_SLIM_MODEL;

      if (!question) {
        res.status(400).send({
          error: 'Invalid text',
          message: 'error',
        });
        return;
      }

      const { knowledges, totalTokens: embeddingTokens } = await getKnowledges({
        question,
        resultCount: knowledgeCount,
      });
      const prompt = await createPrompt(knowledges, question, promptTemplate);

      const { response, totalTokens } = await getLlmResponse(prompt, question, 'test', [], { model });
      res.send({
        knowledges,
        message: 'success',
        model,
        prompt,
        response,
        tokens: embeddingTokens + totalTokens,
      });
    } catch (e) {
      logError({ withStdOut: true }, 'llm_response error:', e);
      res.status(500).send({
        error: e.message,
        message: 'error',
      });
    }
  },
);

export default routerLLM;
