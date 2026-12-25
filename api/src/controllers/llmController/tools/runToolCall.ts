import { z } from 'zod';

import type { ToolCall } from '../providers/types.ts';
import type { LlmTool, ToolContext } from './types.ts';

import { logError, logInfo } from '../../../utils/logger.ts';

/** What a call gives back to the model. After a lookup, even a refused one, the model needs it to go on. */
export type ToolReply = { isLookup: boolean; text: string };

/**
 * Runs a call of the model, which nothing has checked: it can name no tool, or break the schema of its tool. It never
 * throws: the model reads why its call was refused, or that the tool failed.
 */
export async function runToolCall(
  { input, name }: ToolCall,
  offeredTools: readonly LlmTool[],
  context: ToolContext,
): Promise<ToolReply> {
  const { logContext, toolTrace } = context;
  const tool = offeredTools.find((offered) => offered.name === name);
  if (!tool) {
    logError(logContext, 'LLM tool refused: unknown name', { name });
    return { isLookup: false, text: `Error: there is no tool named ${name}.` };
  }

  const isLookup = tool.kind === 'lookup';
  const parsed = tool.inputSchema.safeParse(input);
  if (!parsed.success) {
    const reason = z.prettifyError(parsed.error);
    logError(logContext, 'LLM tool refused: invalid input', { name, reason });
    return { isLookup, text: `Error: invalid input.\n${reason}` };
  }

  logInfo(logContext, 'LLM tool', { name });
  const call = { input: parsed.data, name };
  try {
    if (isLookup) {
      // before it runs: a search that fails still tells what the LLM looked for
      toolTrace.toolCalls.push(call);
      return { isLookup, text: await tool.run(parsed.data, context) };
    }
    const refusal = tool.run(parsed.data, context);
    if (refusal !== undefined) {
      logInfo(logContext, 'LLM tool refused by its rules', { name, refusal });
      return { isLookup, text: `Refused: ${refusal}` };
    }
    toolTrace.toolCalls.push(call);
    return { isLookup, text: 'Done.' };
  } catch (error) {
    logError(logContext, 'LLM tool failed', { error, name });
    return { isLookup, text: 'Error: the tool failed. Answer without it.' };
  }
}
