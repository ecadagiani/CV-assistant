/** What the tests of the provider adapters send about the tools, and how they read a stream. */
import type { ChatEvent, ToolDefinition, ToolRound } from '../../src/controllers/llmController/providers/types.ts';

const inputSchema = { properties: { word: { type: 'string' } }, type: 'object' };

export const TWO_TOOLS: ToolDefinition[] = [
  { description: 'Looks a word up.', inputSchema, name: 'lookup' },
  { description: 'Marks the answer.', inputSchema, name: 'mark' },
];

/** The results of a turn that called both tools: the calls have the ids `a` and `b` in the tests. */
export const TWO_RESULTS: ToolRound['results'] = [
  { callId: 'a', text: 'found zebu' },
  { callId: 'b', text: 'Done.' },
];

export async function collectEvents(events: AsyncGenerator<ChatEvent>): Promise<ChatEvent[]> {
  const result: ChatEvent[] = [];
  for await (const event of events) result.push(event);
  return result;
}
