import express from 'express';

import { answerTestQuestion, populateKnowledgeBase } from '../../controllers/llmController/index.ts';
import { getSettings } from '../../controllers/settingController/index.ts';
import { logError } from '../../utils/logger/index.ts';
import { adminAuth, errorMessage } from '../shared/index.ts';
import { parseHistory } from './historyQuery.ts';
import { parseKnowledgeQuery } from './knowledgeQuery.ts';

const routerLLM = express.Router();

routerLLM.post('/populate_knowledges', adminAuth(), async (req, res) => {
  try {
    // The body as the admin sends it. Express 5 leaves it undefined for a request without a JSON body
    const body = (req.body ?? {}) as {
      deleteMissing?: unknown;
      forceEmbedding?: boolean;
      knowledges?: unknown;
      updateIfTextChanged?: boolean;
    };
    const { knowledges } = body;

    if (!knowledges || !Array.isArray(knowledges) || knowledges.length === 0) {
      res.status(400).send({
        error: 'Invalid knowledges',
        message: 'error',
      });
      return;
    }
    // checked just below: each entry has a key and a text
    const entries = knowledges as { key: string; text: string }[];
    for (const [i, knowledge] of entries.entries()) {
      if (!knowledge.key || !knowledge.text) {
        res.status(400).send({
          error: `Invalid knowledge, at index: ${String(i)}`,
          message: 'error',
        });
        return;
      }
    }

    // deletes, so only a real boolean: a "false" string must not mean yes
    if (body.deleteMissing !== undefined && typeof body.deleteMissing !== 'boolean') {
      res.status(400).send({
        error: 'Invalid deleteMissing, a boolean expected',
        message: 'error',
      });
      return;
    }

    /* eslint-disable @typescript-eslint/prefer-nullish-coalescing -- any falsy value means no */
    const updateIfTextChanged = body.updateIfTextChanged || false;
    const forceEmbedding = body.forceEmbedding || false;
    /* eslint-enable @typescript-eslint/prefer-nullish-coalescing */
    const deleteMissing = body.deleteMissing ?? false;
    const result = await populateKnowledgeBase(entries, { deleteMissing, forceEmbedding, updateIfTextChanged });

    res.send({
      message: 'success',
      result,
    });
  } catch (e) {
    void logError({ withStdOut: true }, 'llm_populate_knowledges error:', e);
    res.status(500).send({
      error: errorMessage(e),
      message: 'error',
    });
  }
});

/**
 * Answers a question as the chat would, tools included, to test a prompt or a model: nothing is saved, and neither
 * Dialogflow, the semantic cache nor the quota is involved. Query parameters, all optional but the first:
 * - `question`;
 * - `history`: the previous exchanges, oldest first, as the JSON of a list of `{ "user", "assistant" }` texts. The
 *   prompt then holds the knowledge of the previous answers too. Node.js refuses a request whose URL and headers go
 *   over 16 KB;
 * - `prompt` and `model`: in place of the LLM_PROMPT and LLM_SLIM_MODEL settings;
 * - `knowledgeCount` and `knowledgeMaxDistance`: see parseKnowledgeQuery.
 */
routerLLM.get('/response', adminAuth(), async (req, res) => {
  const { LLM_PROMPT, LLM_SLIM_MODEL } = await getSettings('LLM_SLIM_MODEL', 'LLM_PROMPT');

  try {
    // get query text
    // The query as the admin types it: one plain string per parameter
    const query = req.query as Partial<Record<'model' | 'prompt' | 'question', string>>;
    const { question } = query;
    const knowledgeQuery = parseKnowledgeQuery(req.query);
    const historyQuery = parseHistory(req.query['history']);
    /* eslint-disable @typescript-eslint/prefer-nullish-coalescing -- an empty parameter gives the setting */
    const promptTemplate = query.prompt || LLM_PROMPT;
    const model = query.model || LLM_SLIM_MODEL;
    /* eslint-enable @typescript-eslint/prefer-nullish-coalescing */

    if (!question) {
      res.status(400).send({
        error: 'Invalid text',
        message: 'error',
      });
      return;
    }
    if ('error' in knowledgeQuery) {
      res.status(400).send({
        error: knowledgeQuery.error,
        message: 'error',
      });
      return;
    }

    if ('error' in historyQuery) {
      res.status(400).send({
        error: historyQuery.error,
        message: 'error',
      });
      return;
    }

    const { history } = historyQuery;
    const answer = await answerTestQuestion(question, { history, knowledgeQuery, model, promptTemplate });
    res.send({ ...answer, message: 'success', model });
  } catch (e) {
    void logError({ withStdOut: true }, 'llm_response error:', e);
    res.status(500).send({
      error: errorMessage(e),
      message: 'error',
    });
  }
});

export default routerLLM;
