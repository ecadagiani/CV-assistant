import type { LlmTool } from './types.ts';

import { DISPLAY_TOOLS } from './displayLayout.ts';
import { searchKnowledge } from './searchKnowledge.ts';
import { suggestReplies } from './suggestReplies.ts';

/** Every tool of the LLM. To add one, declare it with defineTool in a folder of its own, then list it here. */
export const TOOLS: readonly LlmTool[] = [searchKnowledge, ...DISPLAY_TOOLS, suggestReplies];
