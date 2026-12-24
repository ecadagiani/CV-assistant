import type { AnswerDraft, ToolContext } from '../../src/controllers/llmController/tools/types.ts';

/** The context that the tools of one answer share, whose draft is empty but for the given fields. */
export function fakeToolContext(draft: Partial<AnswerDraft> = {}): ToolContext {
  return {
    draft: { embeddingTokens: 0, searchedKnowledges: [], toolCalls: [], ...draft },
    knowledgeIdsInPrompt: [],
    logContext: { userId: 'visitor' },
  };
}
