import type { Response } from 'express';

import express from 'express';

import { populateKnowledgeBase } from '../../controllers/llmController/knowledge.ts';
import { answerTestQuestion } from '../../controllers/llmController/testAnswer.ts';
import { getSettings } from '../../controllers/settingController/index.ts';
import { requireBasicAuth } from '../adminAuth.ts';
import { parsePopulateBody, parseResponseQuery } from './requests.ts';

export const llmRouter = express.Router();

/** Adds knowledges to the base, updates and deletes those of the base according to the options of the body. */
llmRouter.post('/populate_knowledges', requireBasicAuth, async (req, res) => {
  const body = parsePopulateBody(req.body);
  if ('error' in body) {
    refuse(res, body.error);
    return;
  }
  const { knowledges, ...options } = body;
  res.send({ message: 'success', result: await populateKnowledgeBase(knowledges, options) });
});

/**
 * Answers a question as the chat would, tools included, to test a prompt or a model: nothing is saved, and neither
 * Dialogflow, the semantic cache nor the quota is involved. The settings stand for the parameters left out.
 */
llmRouter.get('/response', requireBasicAuth, async (req, res) => {
  const query = parseResponseQuery(req.query);
  if ('error' in query) {
    refuse(res, query.error);
    return;
  }
  const settings = await getSettings('LLM_PROMPT', 'LLM_SLIM_MODEL');
  const model = query.model ?? settings.LLM_SLIM_MODEL;
  const answer = await answerTestQuestion(query.question, {
    history: query.history ?? [],
    knowledgeLimits: { maxDistance: query.knowledgeMaxDistance, resultCount: query.knowledgeCount },
    model,
    promptTemplate: query.prompt ?? settings.LLM_PROMPT,
  });
  res.send({ ...answer, message: 'success', model });
});

function refuse(res: Response, error: string): void {
  res.status(400).send({ error, message: 'error' });
}
