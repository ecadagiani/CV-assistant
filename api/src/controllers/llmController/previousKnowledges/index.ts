import _ from 'lodash';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { ConversationDocument } from '../../../models/conversation/index.ts';
import type { MessageDocument } from '../../../models/message/index.ts';

import KnowledgeModel from '../../../models/knowledge/index.ts';
import { getSettings } from '../../settingController/index.ts';

/**
 * Finds the knowledge entries behind the previous LLM answers of a conversation. With them in its prompt, the LLM can
 * go on with a subject that the question does not name ("why?"), and still sees what its earlier answers rest on.
 *
 * @param conversation - The conversation, whose messages with a response are read.
 * @param message - The current message, left out; the entries it recorded for its own question are not repeated.
 * @returns The entries with their current text, those of the most recent answer first, without the deleted ones.
 */
export async function getPreviousKnowledges(
  conversation: Pick<ConversationDocument, 'findPreviousMessagesNotEmpty'>,
  message: Pick<MessageDocument, '_id' | 'knowledges'>,
): Promise<{ knowledgeText: string | undefined }[]> {
  const { LLM_KNOWLEDGE_COUNT_PER_PREVIOUS_ANSWER, LLM_KNOWLEDGE_PREVIOUS_ANSWERS_MAX } = await getSettings(
    'LLM_KNOWLEDGE_PREVIOUS_ANSWERS_MAX',
    'LLM_KNOWLEDGE_COUNT_PER_PREVIOUS_ANSWER',
  );
  const previousMessages = await conversation.findPreviousMessagesNotEmpty(message._id);
  const ids = _.chain(previousMessages)
    // a timeout or an error leaves the entries of its question on the message, but gave no answer
    .filter(({ knowledges, responseId }) => responseId === RESPONSE_ID.R_LLM && knowledges.length > 0)
    .takeRight(LLM_KNOWLEDGE_PREVIOUS_ANSWERS_MAX)
    .reverse()
    .flatMap(({ knowledges }) => _.take(knowledges, LLM_KNOWLEDGE_COUNT_PER_PREVIOUS_ANSWER))
    .map(String)
    .uniq()
    .difference(message.knowledges.map(String))
    .value();
  if (ids.length === 0) return [];

  // MongoDB returns the entries in its own order
  const entries = _.keyBy(await KnowledgeModel.find({ _id: { $in: ids } }), ({ _id }) => _id.toString());
  return _.compact(ids.map((id) => entries[id])).map(({ text }) => ({ knowledgeText: text ?? undefined }));
}
