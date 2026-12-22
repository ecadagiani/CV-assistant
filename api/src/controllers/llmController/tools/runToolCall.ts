import { z } from 'zod';

import type { ToolCall } from '../providers/types.ts';
import type { LlmTool, ToolContext } from './types.ts';

import { logError, logInfo } from '../../../utils/logger/index.ts';

/**
 * Runs a call of the model, which is untrusted: the name must be one of the tools offered, and the input must pass the
 * schema of the tool. A call accepted is recorded on the message. A call refused or a tool that fails is logged, and
 * never throws.
 *
 * @returns The text to give back to the model: what a lookup found, or why the call failed. Undefined after an action.
 */
export async function runToolCall(
  { input, name }: ToolCall,
  offeredTools: readonly LlmTool[],
  context: ToolContext,
): Promise<string | undefined> {
  const logContext = { conversationId: context.message.conversation };
  const tool = offeredTools.find((offered) => offered.name === name);
  if (!tool) {
    void logError(logContext, 'LLM tool refused: unknown name', { name });
    return `Error: there is no tool named ${name}.`;
  }
  const parsed = tool.input.safeParse(input);
  if (!parsed.success) {
    const reason = z.prettifyError(parsed.error);
    void logError(logContext, 'LLM tool refused: invalid input', { name, reason });
    return `Error: invalid input.\n${reason}`;
  }

  void logInfo(logContext, 'LLM tool', { input: parsed.data, name });
  context.message.toolCalls.push({ input: parsed.data, name });
  try {
    if (tool.kind === 'lookup') return await tool.run(parsed.data, context);
    await tool.run(parsed.data, context);
    return undefined;
  } catch (error) {
    void logError(logContext, 'LLM tool failed', { error, name });
    return 'Error: the tool failed. Answer without it.';
  }
}
