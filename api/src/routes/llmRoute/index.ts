import express from 'express';

import {
  createPrompt,
  getKnowledges,
  getLlmResponse,
  populateKnowledgeBase,
} from '../../controllers/llmController/index.ts';
import { getSettings } from '../../controllers/settingController/index.ts';
import { logError } from '../../utils/logger/index.ts';
import { adminAuth, errorMessage } from '../shared/index.ts';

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

/** A query parameter as a number: undefined when it is missing, empty or blank, NaN when it is not a number. */
function numberParameter(value: string | undefined): number | undefined {
  return value === undefined || value.trim() === '' ? undefined : Number(value);
}

routerLLM.get('/response', adminAuth(), async (req, res) => {
  const { LLM_PROMPT, LLM_SLIM_MODEL } = await getSettings('LLM_SLIM_MODEL', 'LLM_PROMPT');

  try {
    // get query text
    // The query as the admin types it: one plain string per parameter
    const query = req.query as Partial<
      Record<'knowledgeCount' | 'knowledgeMaxDistance' | 'model' | 'prompt' | 'question', string>
    >;
    const { question } = query;
    // undefined lets getKnowledges read the setting; an explicit 0 turns the distance filter off
    const knowledgeCount = numberParameter(query.knowledgeCount);
    const knowledgeMaxDistance = numberParameter(query.knowledgeMaxDistance);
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
    if (knowledgeCount !== undefined && !(Number.isInteger(knowledgeCount) && knowledgeCount > 0)) {
      res.status(400).send({
        error: 'Invalid knowledgeCount, a positive integer',
        message: 'error',
      });
      return;
    }
    // also refuses NaN
    if (knowledgeMaxDistance !== undefined && !(knowledgeMaxDistance >= 0)) {
      res.status(400).send({
        error: 'Invalid knowledgeMaxDistance, a number from 0 (no filter)',
        message: 'error',
      });
      return;
    }

    const { knowledges, totalTokens: embeddingTokens } = await getKnowledges({
      maxDistance: knowledgeMaxDistance,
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
    void logError({ withStdOut: true }, 'llm_response error:', e);
    res.status(500).send({
      error: errorMessage(e),
      message: 'error',
    });
  }
});

export default routerLLM;
