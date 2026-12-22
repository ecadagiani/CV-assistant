import type { LlmTool } from './types.ts';

import { searchKnowledge } from './searchKnowledge/index.ts';

/** Every tool of the LLM. To add one, declare it with defineTool in a folder of its own, then list it here. */
export const TOOLS: readonly LlmTool[] = [searchKnowledge];
