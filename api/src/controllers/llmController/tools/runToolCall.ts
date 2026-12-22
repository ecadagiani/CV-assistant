import { z } from 'zod';

import type { ToolCall } from '../providers/types.ts';
import type { LlmTool, ToolContext } from './types.ts';

import { logError, logInfo } from '../../../utils/logger/index.ts';

export type ToolReply = { needsAnswer: boolean; text: string };

/**
 * Runs a call of the model, which is untrusted: the name must be one of the tools offered, and the input must pass the
 * schema of the tool. A call accepted is recorded on the message. A call refused, by its schema or by the rules of its
 * action, or a tool that fails is logged, and never throws.
 *
 * @returns The text to give back to the model, and whether the model needs it to answer: only for a lookup, even refused.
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
    return { needsAnswer: false, text: `Error: there is no tool named ${name}.` };
  }
  const needsAnswer = tool.kind === 'lookup';
  const parsed = tool.input.safeParse(input);
  if (!parsed.success) {
    const reason = z.prettifyError(parsed.error);
    void logError(logContext, 'LLM tool refused: invalid input', { name, reason });
    return { needsAnswer, text: `Error: invalid input.\n${reason}` };
  }

  void logInfo(logContext, 'LLM tool', { input: parsed.data, name });
  const record = () => context.message.toolCalls.push({ input: parsed.data, name });
  try {
    // the record is what the answer shows and what the LLM looked for: an action counts once accepted, a lookup even when
    // it fails, so it is recorded before it runs
    if (tool.kind === 'lookup') {
      record();
      return { needsAnswer, text: await tool.run(parsed.data, context) };
    }
    const refusal = await tool.run(parsed.data, context);
    if (refusal !== undefined) {
      void logInfo(logContext, 'LLM tool refused by its rules', { name, refusal });
      return { needsAnswer, text: `Refused: ${refusal}` };
    }
    record();
    return { needsAnswer, text: 'Done.' };
  } catch (error) {
    void logError(logContext, 'LLM tool failed', { error, name });
    return { needsAnswer, text: 'Error: the tool failed. Answer without it.' };
  }
}
