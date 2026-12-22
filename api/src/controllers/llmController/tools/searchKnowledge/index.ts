import { Types } from 'mongoose';
import { z } from 'zod';

import { getSetting } from '../../../settingController/index.ts';
import { getKnowledges } from '../../knowledge/index.ts';
import { defineTool } from '../types.ts';

const QUERY_MAX_LENGTH = 300;

/** Searches the knowledge base with a query of the LLM, for a question whose own wording finds nothing. */
export const searchKnowledge = defineTool({
  description:
    'Searches the knowledge base about Eden Cadagiani for entries that the prompt does not hold. Call it when the entries of the prompt lack what the question needs, such as a follow-up that does not name its subject.',
  input: z.strictObject({
    query: z
      .string()
      .trim()
      .min(1)
      .max(QUERY_MAX_LENGTH)
      .describe(
        'What to look for, in one sentence that names the subject in full: nothing else says what it is about.',
      ),
  }),
  kind: 'lookup',
  name: 'search_knowledge',
  async run({ query }, { message, previousKnowledgeIds }) {
    const { knowledges, totalTokens } = await getKnowledges({
      question: query,
      resultCount: await getSetting('LLM_KNOWLEDGE_SEARCH_COUNT'),
    });
    // the answer is not over: it has no completion tokens yet
    message.tokens = { embedding: (message.tokens?.embedding ?? 0) + totalTokens };

    const idsInPrompt = new Set([...message.knowledges.map(String), ...previousKnowledgeIds]);
    const found = knowledges.filter(({ knowledgeId }) => !idsInPrompt.has(knowledgeId));
    if (found.length === 0) return 'Nothing found beyond the entries of the prompt.';
    // first: the next answers carry only the first entries of this one (LLM_KNOWLEDGE_COUNT_PER_PREVIOUS_ANSWER)
    message.knowledges = [...found.map(({ knowledgeId }) => new Types.ObjectId(knowledgeId)), ...message.knowledges];
    return found.map(({ knowledgeText }) => knowledgeText).join('\n');
  },
});
