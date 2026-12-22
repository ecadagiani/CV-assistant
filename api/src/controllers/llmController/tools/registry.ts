import type { LlmTool } from './types.ts';

import { DISPLAY_TOOLS } from './displayLayout/index.ts';
import { searchKnowledge } from './searchKnowledge/index.ts';
import { suggestReplies } from './suggestReplies/index.ts';

/** Every tool of the LLM. To add one, declare it with defineTool in a folder of its own, then list it here. */
export const TOOLS: readonly LlmTool[] = [searchKnowledge, ...DISPLAY_TOOLS, suggestReplies];
