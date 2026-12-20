/** The knowledge options of GET /llm/response, as getKnowledges takes them. */
export type KnowledgeQuery = { maxDistance: number | undefined; resultCount: number | undefined };

/**
 * A query parameter as a number: undefined when it is missing, empty or blank, NaN when it is not a number or is
 * given several times (Express then hands an array).
 */
function numberParameter(value: unknown): number | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string') return Number.NaN;
  return value.trim() === '' ? undefined : Number(value);
}

/**
 * Reads the knowledgeCount and knowledgeMaxDistance parameters of GET /llm/response. A missing, empty or blank
 * parameter gives undefined, which lets getKnowledges read the setting. An explicit knowledgeMaxDistance of 0 is
 * kept: it turns the distance filter off.
 * @param query - The query of the request, as Express parsed it.
 * @param query.knowledgeCount - The most knowledge entries to retrieve, a positive integer.
 * @param query.knowledgeMaxDistance - The farthest an entry can be from the question, 0 or more.
 * @returns The options, or the error of the 400 answer when a parameter is invalid.
 */
export function parseKnowledgeQuery(query: {
  knowledgeCount?: unknown;
  knowledgeMaxDistance?: unknown;
}): { error: string } | KnowledgeQuery {
  const resultCount = numberParameter(query.knowledgeCount);
  const maxDistance = numberParameter(query.knowledgeMaxDistance);

  // a safe integer: a larger one is written with an exponent, which the Redis query refuses
  if (resultCount !== undefined && !(Number.isSafeInteger(resultCount) && resultCount > 0)) {
    return { error: 'Invalid knowledgeCount, a positive integer' };
  }
  if (maxDistance !== undefined && (Number.isNaN(maxDistance) || maxDistance < 0)) {
    return { error: 'Invalid knowledgeMaxDistance, a number of 0 or more (0 turns the filter off)' };
  }
  return { maxDistance, resultCount };
}
