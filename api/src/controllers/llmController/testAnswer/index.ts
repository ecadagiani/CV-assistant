import _ from 'lodash';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { MessageDocument } from '../../../models/message/index.ts';
import type { PreviousExchange } from '../chat/index.ts';
import type { KnowledgeEntry } from '../knowledge/index.ts';

import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../../../constants.ts';
import Message from '../../../models/message/index.ts';
import { startAnswer } from '../answer/index.ts';
import { findKnowledges, retrieveKnowledges } from '../knowledge/index.ts';

type TestAnswerOptions = {
  /** The previous exchanges, oldest first. */
  history: PreviousExchange[];
  /** The limits of the entries retrieved for each question, in place of the settings (see getKnowledges). */
  knowledgeQuery: { maxDistance: number | undefined; resultCount: number | undefined };
  /** The provider:model id. */
  model: string;
  promptTemplate: string;
};

/**
 * Answers a question as the chat does after the exchanges of `history`, to test a prompt or a model. The messages it
 * builds are never saved. The knowledge entries of the history are those that its questions retrieve now.
 *
 * @returns The answer with what it rests on: the prompt, the entries of the question, those of the previous answers,
 *   those the LLM searched for, and the tools it called, which hold the layouts it displays and the
 *   replies it proposes. `tokens` adds up the embeddings and every request to the LLM.
 */
export async function answerTestQuestion(
  question: string,
  { history, knowledgeQuery, model, promptTemplate }: TestAnswerOptions,
) {
  let embeddingTokens = 0;
  const retrieve = async (message: MessageDocument, text: string) => {
    const { knowledges, totalTokens } = await retrieveKnowledges(message, { ...knowledgeQuery, question: text });
    embeddingTokens += totalTokens;
    return knowledges;
  };

  const previousMessages: MessageDocument[] = [];
  for (const { assistant, user } of history) {
    const previousMessage = new Message({
      responseId: RESPONSE_ID.R_LLM,
      responses: [{ content: { text: assistant }, type: RESPONSE_TYPE.LLM_RESPONSE }],
      userMessage: { content: { text: user }, type: USER_MESSAGE_TYPE.DEFAULT },
    });
    await retrieve(previousMessage, user);
    previousMessages.push(previousMessage);
  }
  const conversation = { findPreviousMessagesNotEmpty: () => Promise.resolve(previousMessages) };

  const message = new Message({
    responseId: RESPONSE_ID.R_LLM,
    userMessage: { content: { text: question }, type: USER_MESSAGE_TYPE.DEFAULT },
  });
  const knowledges = await retrieve(message, question);
  message.tokens = { embedding: embeddingTokens };
  const { previousKnowledges, prompt, stream } = await startAnswer(conversation, message, {
    knowledges,
    model,
    promptTemplate,
    question,
    userId: 'test',
  });
  let response = '';
  let llmTokens = 0;
  for await (const item of stream) {
    ({ response } = item);
    llmTokens = item.totalTokens ?? 0;
  }

  const retrievedIds = knowledges.map(({ knowledgeId }) => knowledgeId);
  const searchedKnowledges: KnowledgeEntry[] = await findKnowledges(
    _.difference(message.knowledges.map(String), retrievedIds),
  );
  return {
    knowledges,
    previousKnowledges,
    prompt,
    response,
    searchedKnowledges,
    tokens: (message.tokens.embedding ?? 0) + llmTokens,
    toolCalls: message.toolCalls.map(({ input, name }) => ({ input, name })),
  };
}
