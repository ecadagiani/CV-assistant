import { z } from 'zod';

import type { ToolCall } from '../providers/types.ts';
import type { LlmTool, ToolContext } from './types.ts';

import { logError, logInfo } from '../../../utils/logger.ts';

/** The text to give back to the model, and whether it needs it to answer: only after a lookup, even refused. */
export type ToolReply = { needsAnswer: boolean; text: string };

/**
 * Runs a call of the model, which nothing has checked: it can name no tool, or break the schema of its tool. It never
 * throws: the model reads why its call was refused, or that the tool failed.
 */
export async function runToolCall(
  { input, name }: ToolCall,
  offeredTools: readonly LlmTool[],
  context: ToolContext,
): Promise<ToolReply> {
  const { draft, logContext } = context;
  const tool = offeredTools.find((offered) => offered.name === name);
  if (!tool) {
    logError(logContext, 'LLM tool refused: unknown name', { name });
    return { needsAnswer: false, text: `Error: there is no tool named ${name}.` };
  }

  const needsAnswer = tool.kind === 'lookup';
  const parsed = tool.input.safeParse(input);
  if (!parsed.success) {
    const reason = z.prettifyError(parsed.error);
    logError(logContext, 'LLM tool refused: invalid input', { name, reason });
    return { needsAnswer, text: `Error: invalid input.\n${reason}` };
  }

  logInfo(logContext, 'LLM tool', { name });
  const call = { input: parsed.data, name };
  try {
    if (tool.kind === 'lookup') {
      // before it runs: a search that fails still tells what the LLM looked for
      draft.toolCalls.push(call);
      return { needsAnswer, text: await tool.run(parsed.data, context) };
    }
    const refusal = tool.run(parsed.data, context);
    if (refusal !== undefined) {
      logInfo(logContext, 'LLM tool refused by its rules', { name, refusal });
      return { needsAnswer, text: `Refused: ${refusal}` };
    }
    draft.toolCalls.push(call);
    return { needsAnswer, text: 'Done.' };
  } catch (error) {
    logError(logContext, 'LLM tool failed', { error, name });
    return { needsAnswer, text: 'Error: the tool failed. Answer without it.' };
  }
}
