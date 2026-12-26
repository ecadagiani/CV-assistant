/** What the LLM routes accept. Each parser gives the values, or the error to answer. */
import { z } from 'zod';

import { newKnowledgeSchema } from '../../controllers/llmController/knowledge.ts';

const nonEmptyText = z.string().min(1);
const isTruthy = z.unknown().optional().transform(Boolean);

const populateBodySchema = z.object({
  // it deletes, so only a real boolean: the string "false" must not mean yes
  deleteMissing: z.boolean().default(false),
  forceEmbedding: isTruthy,
  knowledges: z.array(newKnowledgeSchema).min(1),
  updateIfTextChanged: isTruthy,
});

/** Reads the body of POST /llm/populate_knowledges. */
export function parsePopulateBody(body: unknown): { error: string } | z.output<typeof populateBodySchema> {
  const { data, error } = populateBodySchema.safeParse(body);
  if (data) return data;
  const [field, index] = error.issues[0]?.path ?? [];
  if (field === 'deleteMissing') return { error: 'Invalid deleteMissing, a boolean expected' };
  return { error: index === undefined ? 'Invalid knowledges' : `Invalid knowledge, at index: ${String(index)}` };
}

const responseQuerySchema = z.object({
  /** The previous exchanges, oldest first. Node.js refuses a request whose URL and headers go over 16 KB. */
  history: optional(fromJson(z.array(z.strictObject({ assistant: nonEmptyText, user: nonEmptyText })))),
  knowledgeCount: optional(z.coerce.number().int().positive()),
  /** As a squared L2 distance. */
  knowledgeMaxDistance: optional(z.coerce.number().min(0)),
  /** A provider:model id. */
  model: optional(z.string()),
  prompt: optional(z.string()),
  question: nonEmptyText,
});

const RESPONSE_QUERY_ERRORS: Record<string, string> = {
  history: 'Invalid history, the JSON of a list of { "user", "assistant" } texts',
  knowledgeCount: 'Invalid knowledgeCount, a positive integer',
  knowledgeMaxDistance: 'Invalid knowledgeMaxDistance, a number of 0 or more (0 turns the filter off)',
  question: 'Invalid text',
};

/** Reads the query of GET /llm/response. */
export function parseResponseQuery(query: unknown): { error: string } | z.output<typeof responseQuerySchema> {
  const { data, error } = responseQuerySchema.safeParse(query);
  if (data) return data;
  const parameter = String(error.issues[0]?.path[0]);
  return { error: RESPONSE_QUERY_ERRORS[parameter] ?? `Invalid ${parameter}` };
}

/** A parameter that may be missing. Left blank, it counts as missing. */
function optional<Schema extends z.ZodType>(schema: Schema) {
  return z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    schema.optional(),
  );
}

function fromJson<Schema extends z.ZodType>(schema: Schema) {
  return z
    .string()
    .transform((json, context): unknown => {
      try {
        return JSON.parse(json);
      } catch {
        context.addIssue('Not JSON');
        return z.NEVER;
      }
    })
    .pipe(schema);
}
