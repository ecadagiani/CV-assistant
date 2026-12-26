/** Contract of the tools that the LLM can call while it answers: one file per tool, listed in registry.ts. */
import type { z } from 'zod';

import type { LogContext } from '../../../utils/logger.ts';

/** A call of the LLM, with the input that its tool accepted. */
export type ToolCallRecord = { input: unknown; name: string };

/** What the tools leave behind them, beside the text of the LLM. */
export type ToolTrace = {
  embeddingTokens: number;
  /** The ids of the knowledge entries that the LLM searched for, those of the last search first. */
  searchedKnowledges: string[];
  toolCalls: ToolCallRecord[];
};

export type ToolContext = {
  knowledgeIdsInPrompt: string[];
  logContext: LogContext;
  /** The tools add to it. */
  toolTrace: ToolTrace;
};

type ToolBase<Schema extends z.ZodType> = {
  /** Tells the model what the tool does and when to call it. */
  description: string;
  /** Checked before `run`, and sent to the model as a JSON Schema: describe each field. */
  inputSchema: Schema;
  /** Letters, digits and underscores. */
  name: string;
};

/** Finds something for the model, which is asked again with the text returned, and goes on with its answer. */
type LookupTool<Schema extends z.ZodType> = {
  kind: 'lookup';
  run: (input: z.output<Schema>, context: ToolContext) => Promise<string>;
} & ToolBase<Schema>;

/**
 * Adds something to the answer: its call, kept in the trace, which the chat reads once the text is complete. The model
 * needs nothing back, so it is asked again only if the answer has no text yet: an action never replaces the answer.
 */
type ActionTool<Schema extends z.ZodType> = {
  kind: 'action';
  /** Checks the call against the trace: gives why it is refused, for the model, or undefined to accept it. */
  run: (input: z.output<Schema>, context: ToolContext) => string | undefined;
} & ToolBase<Schema>;

export type LlmTool<Schema extends z.ZodType = z.ZodType> = ActionTool<Schema> | LookupTool<Schema>;

/** Declares a tool, whose `run` receives the input as its schema types it. */
export function defineTool<Schema extends z.ZodType>(tool: LlmTool<Schema>): LlmTool {
  // the tools of the registry have different inputs: runToolCall parses each with the schema of its own tool
  return tool as unknown as LlmTool;
}
