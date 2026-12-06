import _ from 'lodash';
import OpenAI from 'openai';

import { OPENAI_API_KEY } from '../../config.js';
import { getSetting } from '../settingController.js';
import { getTokensLength } from './token.js';
// https://redis.io/learn/howtos/solutions/vector/getting-started-vector

export const openAiClient = new OpenAI({
  apiKey: OPENAI_API_KEY,
});

/**
 * Creates a prompt by replacing placeholders in the prompt template with provided knowledge matches and user question.
 *
 * @param {Array} knowledgesMatch - An array of objects containing knowledge matches.
 * @param {string} knowledgesMatch[].knowledgeText - The knowledge text to be included in the prompt.
 * @param {string} userQuestion - The user's question to be included in the prompt.
 * @param {string} [promptTemplate=LLM_PROMPT] - The template for the prompt with placeholders for knowledges and user question.
 * @returns {string} The generated prompt with the placeholders replaced.
 */
export async function createPrompt(knowledgesMatch, userQuestion, promptTemplate = null) {
  const LLM_PROMPT = await getSetting('LLM_PROMPT');
  if (!promptTemplate) {
    promptTemplate = LLM_PROMPT;
  }
  const knowledges = knowledgesMatch.map((k) => k.knowledgeText).join('\n');
  let prompt = promptTemplate;
  if (promptTemplate.includes('{{knowledges}}')) {
    prompt = prompt.replace('{{knowledges}}', knowledges);
  }
  if (promptTemplate.includes('{{userQuestion}}')) {
    prompt = prompt.replace('{{userQuestion}}', userQuestion);
  }
  if (promptTemplate.includes('{{datetime}}')) {
    prompt = prompt.replace('{{datetime}}', `${new Date().toDateString()} ${new Date().toTimeString()}`);
  }
  return prompt;
}

/**
 * Fetches a response from the OpenAI language model based on the provided prompt and user settings.
 *
 * @param {string} prompt - The prompt to send to the OpenAI model.
 * @param {string} userId - The ID of the user making the request.
 * @param {Object} options - Optional settings for the OpenAI model.
 * @param {string} [options.model] - The model to use for generating the response.
 * @param {number} [options.frequencyPenalty=0] - Number between -2.0 and 2.0. Positive values penalize new tokens based on their existing frequency in the text so far, decreasing the model's likelihood to repeat the same line verbatim.
 * @param {number} [options.presencePenalty=0] - Number between -2.0 and 2.0. Positive values penalize new tokens based on whether they appear in the text so far, increasing the model's likelihood to talk about new topics.
 * @param {number} [options.temperature=1] - What sampling temperature to use, between 0 and 2. Higher values like 0.8 will make the output more random, while lower values like 0.2 will make it more focused and deterministic.
 * @returns {Promise<Stream<OpenAI.Chat.Completions.ChatCompletionChunk> | OpenAI.Chat.Completions.ChatCompletion>} The response from the OpenAI model.
 * @throws Will throw an error if the OpenAI API request fails.
 */
export async function fetchLlmResponse(
  prompt,
  userQuestion,
  userId,
  previousMessages = [],
  { frequencyPenalty = 0, model, presencePenalty = 0, stream = false, temperature = 1 } = {},
) {
  return openAiClient.chat.completions.create({
    frequency_penalty: frequencyPenalty,
    messages: [
      { content: prompt, role: 'system' },
      ..._.flatMap(previousMessages, ({ assistant, user }) => [
        { content: user, role: 'user' },
        { content: assistant, role: 'assistant' },
      ]),
      { content: userQuestion, role: 'user' },
    ],
    model,
    presence_penalty: presencePenalty,
    stream,
    temperature,
    user: userId,
  });
}

/**
 * Fetches a response from the OpenAI language model based on the provided prompt and user settings.
 *
 * @param {string} prompt - The prompt to send to the OpenAI model.
 * @param {string} userId - The ID of the user making the request.
 * @param {Object} options - Optional settings for the OpenAI model.
 * @param {string} [options.model] - The model to use for generating the response.
 * @param {number} [options.frequencyPenalty=0] - Number between -2.0 and 2.0. Positive values penalize new tokens based on their existing frequency in the text so far, decreasing the model's likelihood to repeat the same line verbatim.
 * @param {number} [options.presencePenalty=0] - Number between -2.0 and 2.0. Positive values penalize new tokens based on whether they appear in the text so far, increasing the model's likelihood to talk about new topics.
 * @param {number} [options.temperature=1] - What sampling temperature to use, between 0 and 2. Higher values like 0.8 will make the output more random, while lower values like 0.2 will make it more focused and deterministic.
 * @returns {Promise<{response: string, totalTokens: number}>} The response from the OpenAI model.
 * @throws Will throw an error if the OpenAI API request fails.
 */
export async function getLlmResponse(prompt, userQuestion, userId, previousMessages = [], options = {}) {
  const response = await fetchLlmResponse(prompt, userQuestion, userId, previousMessages, options);

  if (response?.choices?.length === 0) {
    return {};
  }

  // Return the OpenAI response (assuming first choice is the desired output)
  return {
    response: response.choices[0].message.content,
    totalTokens: response.usage?.total_tokens,
  };
}

/**
 * Streams a response from the OpenAI language model based on the provided prompt and user settings.
 *
 * @param {string} prompt - The prompt to send to the OpenAI model.
 * @param {string} userQuestion - The question asked by the user.
 * @param {string} userId - The ID of the user making the request.
 * @param {Object} options - Optional settings for the OpenAI model.
 * @param {string} [options.model] - The model to use for generating the response.
 * @param {number} [options.frequencyPenalty=0] - Number between -2.0 and 2.0. Positive values penalize new tokens based on their existing frequency in the text so far, decreasing the model's likelihood to repeat the same line verbatim.
 * @param {number} [options.presencePenalty=0] - Number between -2.0 and 2.0. Positive values penalize new tokens based on whether they appear in the text so far, increasing the model's likelihood to talk about new topics.
 * @param {number} [options.temperature=1] - What sampling temperature to use, between 0 and 2. Higher values like 0.8 will make the output more random, while lower values like 0.2 will make it more focused and deterministic.
 * @returns {AsyncGenerator<{response: string, isDone: boolean, isStreamDone: boolean, content?: string, totalTokens?: number}>}
 *   Yields the full response so far after each chunk, then a last item with isDone and the total number of tokens.
 * @throws Will throw an error if the OpenAI API request fails.
 */
export async function* streamLlmResponse(prompt, userQuestion, userId, previousMessages = [], options = {}) {
  let response = '';

  const stream = await fetchLlmResponse(prompt, userQuestion, userId, previousMessages, {
    ...options,
    stream: true,
  });

  // eslint-disable-next-line no-restricted-syntax
  for await (const chunk of stream) {
    const content = chunk.choices[0]?.delta?.content || '';
    response += content;
    yield {
      content,
      isDone: false,
      isStreamDone: !!chunk.choices[0]?.finish_reason,
      response,
    };
  }

  const systemPromptToken = await getTokensLength(prompt, options.model);
  const questionToken = await getTokensLength(userQuestion, options.model);
  const promptToken = systemPromptToken + questionToken + 11; // 11 because of the openAI system to pass system prompt and question
  const responseToken = await getTokensLength(response, options.model);

  yield {
    isDone: true,
    isStreamDone: true,
    response,
    totalTokens: promptToken + responseToken,
  };
}
