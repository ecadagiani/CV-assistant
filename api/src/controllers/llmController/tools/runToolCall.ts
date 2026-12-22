import { z } from 'zod';

import type { ToolCall } from '../providers/types.ts';
import type { LlmTool, ToolContext } from './types.ts';

import { logError, logInfo } from '../../../utils/logger/index.ts';

export type ToolReply = { needsAnswer: boolean; text: string };

/**
 * Runs a call of the model, which is untrusted: the name must be one of the tools offered, and the input must pass the
 * schema of the tool. A call accepted is recorded on the message. A call refused or a tool that fails is logged, and
 * never throws.
 *
 * @returns The text to give back to the model, and whether the call is a reason to ask it again. A lookup is one, even
 *   refused; an action never is. A name that no tool has is one too: the model may have written nothing but that call.
 */
export async function runToolCall(
  { input, name }: ToolCall,
  offeredTools: readonly LlmTool[],
  context: ToolContext,
): Promise<ToolReply> {
  const logContext = { conversationId: context.message.conversation, userId: context.userId };
  const tool = offeredTools.find((offered) => offered.name === name);
  if (!tool) {
    void logError(logContext, 'LLM tool refused: unknown name', { name });
    return { needsAnswer: true, text: `Error: there is no tool named ${name}.` };
  }
  const needsAnswer = tool.kind === 'lookup';
  const parsed = tool.input.safeParse(input);
  if (!parsed.success) {
    const reason = z.prettifyError(parsed.error);
    void logError(logContext, 'LLM tool refused: invalid input', { name, reason });
    return { needsAnswer, text: `Error: invalid input.\n${reason}` };
  }

  void logInfo(logContext, 'LLM tool', { input: parsed.data, name });
  context.message.toolCalls.push({ input: parsed.data, name });
  try {
    if (tool.kind === 'lookup') return { needsAnswer, text: await tool.run(parsed.data, context) };
    await tool.run(parsed.data, context);
    return { needsAnswer, text: 'Done.' };
  } catch (error) {
    void logError(logContext, 'LLM tool failed', { error, name });
    return { needsAnswer, text: 'Error: the tool failed. Answer without it.' };
  }
}
