/** A scripted LLM answer, in the shape streamLlmResponse yields (src/controllers/llmController/openai/index.js). */
export interface LlmChunk {
  isDone: boolean;
  isStreamDone: boolean;
  response: string;
  totalTokens?: number;
}

/**
 * Builds a stream that yields the whole text so far after each chunk, then the total of tokens.
 * Use it as the implementation of the streamLlmResponse mock.
 */
export function fakeLlmStream(chunks: string[], totalTokens: number): () => AsyncGenerator<LlmChunk> {
  return async function* fakeStream(): AsyncGenerator<LlmChunk> {
    let response = '';
    for (const [index, chunk] of chunks.entries()) {
      response += chunk;
      await Promise.resolve();
      yield { isDone: false, isStreamDone: index === chunks.length - 1, response };
    }
    yield { isDone: true, isStreamDone: true, response, totalTokens };
  };
}
