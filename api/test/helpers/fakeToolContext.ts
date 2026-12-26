import type { ToolContext, ToolTrace } from '../../src/controllers/llmController/tools/types.ts';

/** The context that the tools of one answer share, whose trace is empty but for the given fields. */
export function fakeToolContext(toolTrace: Partial<ToolTrace> = {}): ToolContext {
  return {
    knowledgeIdsInPrompt: [],
    logContext: { userId: 'visitor' },
    toolTrace: { embeddingTokens: 0, searchedKnowledges: [], toolCalls: [], ...toolTrace },
  };
}
