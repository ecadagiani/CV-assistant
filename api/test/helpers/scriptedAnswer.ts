/** Runs streamWithTools on a scripted provider. The test file puts its own tools in place of the registry. */
import type { ChatEvent, ChatRequest } from '../../src/controllers/llmController/providers/types.ts';
import type { ToolContext } from '../../src/controllers/llmController/tools/types.ts';

import { streamWithTools } from '../../src/controllers/llmController/tools/index.ts';
import { fakeContext } from './fakeTools.ts';

export const REQUEST: ChatRequest = {
  messages: [{ content: 'Question?', role: 'user' }],
  model: 'model',
  system: 'System.',
  userId: 'user-id',
};
const USAGE = { inputTokens: 1, outputTokens: 1, totalTokens: 2 };

export const text = (value: string): ChatEvent => ({ text: value, type: 'text' });
export const usage: ChatEvent = { type: 'usage', usage: USAGE };
/** The turn of a model that calls these tools, whose ids are call-0, call-1... */
export function turnOf(...calls: [name: string, input: unknown][]): ChatEvent {
  return {
    calls: calls.map(([name, input], index) => ({ id: `call-${String(index)}`, input, name })),
    turn: 'the turn',
    type: 'toolCalls',
  };
}

/** Runs an answer whose requests give these events, one list per request. */
export async function answer(
  turns: ChatEvent[][],
  {
    context = fakeContext(),
    maxRounds = 1,
    signal,
  }: { context?: ToolContext } & Partial<Parameters<typeof streamWithTools>[3]> = {},
) {
  const requests: ChatRequest[] = [];
  const provider = {
    async *streamChat(request: ChatRequest): AsyncGenerator<ChatEvent> {
      const events = turns[requests.length];
      requests.push(request);
      if (!events) throw new Error('One request too many');
      await Promise.resolve();
      yield* events;
    },
  };
  const events: ChatEvent[] = [];
  for await (const event of streamWithTools(provider, REQUEST, context, { maxRounds, signal })) events.push(event);
  return { events, requests, toolCalls: context.message.toolCalls };
}
