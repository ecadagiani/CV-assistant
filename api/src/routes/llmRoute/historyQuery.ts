import { z } from 'zod';

const historySchema = z.array(z.strictObject({ assistant: z.string().min(1), user: z.string().min(1) }));

/** The previous exchanges of GET /llm/response, oldest first. */
export type History = z.output<typeof historySchema>;

/**
 * Reads the history parameter of GET /llm/response: the JSON of a list of exchanges, such as
 * `[{"user":"What are Robin's hobbies?","assistant":"Hiking."}]`.
 * @param value - The parameter, as Express parsed it. Missing or empty, there is no history.
 * @returns The exchanges, or the error of the 400 answer when the parameter is invalid.
 */
export function parseHistory(value: unknown): { error: string } | { history: History } {
  if (value === undefined || value === '') return { history: [] };
  try {
    return { history: historySchema.parse(JSON.parse(z.string().parse(value))) };
  } catch {
    return { error: 'Invalid history, the JSON of a list of { "user", "assistant" } texts' };
  }
}
