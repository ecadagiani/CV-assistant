import _ from 'lodash';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { PreviousMessage } from './history.ts';
import type { KnowledgeEntry } from './knowledgeSearch.ts';

import { getSettings } from '../settingController/index.ts';
import { getKnowledgesByIds } from './knowledgeSearch.ts';

/**
 * Finds the knowledge entries behind the last answers of the LLM, those of the most recent answer first. With them, it
 * can go on with a subject that the question does not name ("why?"), and stands by its earlier answers.
 */
export async function getPreviousKnowledges(
  previousMessages: PreviousMessage[],
  questionKnowledges: KnowledgeEntry[],
): Promise<KnowledgeEntry[]> {
  const { LLM_KNOWLEDGE_COUNT_PER_PREVIOUS_ANSWER, LLM_KNOWLEDGE_PREVIOUS_ANSWERS_MAX } = await getSettings(
    'LLM_KNOWLEDGE_COUNT_PER_PREVIOUS_ANSWER',
    'LLM_KNOWLEDGE_PREVIOUS_ANSWERS_MAX',
  );
  const answers = previousMessages
    // a timeout or an error leaves the entries of its question on the message too, but gave no complete answer
    .filter(({ knowledges, responseId }) => responseId === RESPONSE_ID.R_LLM && knowledges.length > 0)
    .toReversed();
  const ids = _.take(answers, LLM_KNOWLEDGE_PREVIOUS_ANSWERS_MAX).flatMap(({ knowledges }) =>
    _.take(knowledges, LLM_KNOWLEDGE_COUNT_PER_PREVIOUS_ANSWER).map(String),
  );
  const knownIds = questionKnowledges.map(({ knowledgeId }) => knowledgeId);
  return getKnowledgesByIds(_.difference(_.uniq(ids), knownIds));
}
