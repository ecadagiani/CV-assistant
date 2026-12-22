/** A scripted LLM answer, in the shape streamLlmResponse yields (src/controllers/llmController/chat/index.ts). */
export type LlmChunk = {
  isDone: boolean;
  response: string;
  totalTokens?: number;
};

/**
 * Builds a stream that yields the whole text so far after each chunk, then the total of tokens.
 * Use it as the implementation of the streamLlmResponse mock.
 */
export function fakeLlmStream(chunks: string[], totalTokens: number): () => AsyncGenerator<LlmChunk> {
  return async function* fakeStream(): AsyncGenerator<LlmChunk> {
    let response = '';
    for (const chunk of chunks) {
      response += chunk;
      await Promise.resolve();
      yield { isDone: false, response };
    }
    yield { isDone: true, response, totalTokens };
  };
}
