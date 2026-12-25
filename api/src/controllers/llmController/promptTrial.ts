import _ from 'lodash';
import { Types } from 'mongoose';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { PreviousExchange, PreviousMessage } from './history.ts';
import type { KnowledgeEntry, KnowledgeLimits } from './knowledgeSearch.ts';

import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../../constants.ts';
import { mapAsync } from '../../utils/promise.ts';
import { createAnswerStream } from './answer.ts';
import { getKnowledgesByIds, searchKnowledgeBase } from './knowledgeSearch.ts';

type TrialRequest = {
  /** Oldest first. */
  history: PreviousExchange[];
  knowledgeLimits: KnowledgeLimits;
  /** A provider:model id. */
  model: string;
  promptTemplate: string;
  question: string;
};

/**
 * Answers a question as the chat would after these exchanges, to try a prompt or a model, and gives what the answer
 * rests on. The knowledge entries of the history are those that its questions find now.
 */
export async function tryPrompt({ history, knowledgeLimits, model, promptTemplate, question }: TrialRequest) {
  const { knowledges, totalTokens } = await searchKnowledgeBase({ ...knowledgeLimits, question });
  const exchanges = await mapAsync(history, async ({ assistant, user }) => ({
    assistant,
    user,
    ...(await searchKnowledgeBase({ ...knowledgeLimits, question: user })),
  }));
  const { previousKnowledges, prompt, stream, toolTrace } = await createAnswerStream({
    knowledges,
    model,
    previousMessages: exchanges.map(toPreviousMessage),
    promptTemplate,
    question,
    userId: 'test',
  });

  let response = '';
  let completionTokens = 0;
  for await (const item of stream) {
    response = item.text;
    if (item.isDone) completionTokens = item.totalTokens;
  }
  return {
    knowledges,
    previousKnowledges,
    prompt,
    response,
    searchedKnowledges: await getKnowledgesByIds(toolTrace.searchedKnowledges),
    /** Those of every embedding and of every request to the LLM. */
    tokens: totalTokens + _.sumBy(exchanges, 'totalTokens') + toolTrace.embeddingTokens + completionTokens,
    toolCalls: toolTrace.toolCalls,
  };
}

type TrialExchange = { knowledges: KnowledgeEntry[] } & PreviousExchange;

/** The message that the chat would have stored for this exchange. */
function toPreviousMessage({ assistant, knowledges, user }: TrialExchange): PreviousMessage {
  return {
    knowledges: knowledges.map(({ knowledgeId }) => new Types.ObjectId(knowledgeId)),
    responseId: RESPONSE_ID.R_LLM,
    responses: [{ content: { text: assistant }, type: RESPONSE_TYPE.LLM_RESPONSE }],
    toolCalls: [],
    userMessage: { content: { text: user }, type: USER_MESSAGE_TYPE.DEFAULT },
  };
}
