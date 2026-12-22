/** Contract of the tools that the LLM can call while it answers: one folder per tool, listed in registry.ts. */
import type { z } from 'zod';

import type { MessageDocument } from '../../../models/message/index.ts';

/** The answer being built, which every tool reads and adds to. */
export type ToolContext = {
  /** The message of the question, which receives the answer. */
  message: MessageDocument;
  /** The ids of the knowledge entries that the previous answers brought to the prompt. */
  previousKnowledgeIds: string[];
  /** The visitor, for the logs. */
  userId: { toString: () => string };
};

type ToolBase<Schema extends z.ZodType> = {
  /** Tells the model what the tool does and when to call it. */
  description: string;
  /** Checked before `run`, and sent to the model as a JSON Schema: describe each field. */
  input: Schema;
  /** Letters, digits and underscores. */
  name: string;
};

/** Finds something for the model: the model is asked again, with the text returned, and goes on with its answer. */
type LookupTool<Schema extends z.ZodType> = {
  kind: 'lookup';
  run: (input: z.output<Schema>, context: ToolContext) => Promise<string>;
} & ToolBase<Schema>;

/**
 * Adds something to the answer: the call itself, recorded on the message, which the chat reads once the text is
 * complete. The model needs nothing back, so no other request follows once the answer has its text; without text, the
 * model is asked again, because an action never replaces the answer.
 */
type ActionTool<Schema extends z.ZodType> = {
  kind: 'action';
  /** Checks the call against the answer so far: gives why it is refused, for the model, or undefined to accept it. */
  run: (input: z.output<Schema>, context: ToolContext) => Promise<string | undefined> | string | undefined;
} & ToolBase<Schema>;

export type LlmTool<Schema extends z.ZodType = z.ZodType> = ActionTool<Schema> | LookupTool<Schema>;

/** Declares a tool, whose `run` receives the input as its schema types it. */
export function defineTool<Schema extends z.ZodType>(tool: LlmTool<Schema>): LlmTool {
  // the tools of the registry have different inputs: runToolCall parses each with the schema of its own tool
  return tool as unknown as LlmTool;
}
