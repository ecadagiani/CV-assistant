/** The tools of the LLM, the same for every provider: what a request offers, and the rounds of calls of an answer. */
import _ from 'lodash';
import { z } from 'zod';

import type {
  ChatProvider,
  ChatRequest,
  TextEvent,
  ToolCallsEvent,
  ToolDefinition,
  UsageEvent,
} from '../providers/types.ts';
import type { LlmTool, ToolContext } from './types.ts';

import { TOOLS } from './registry.ts';
import { runToolCall } from './runToolCall.ts';

function toDefinition({ description, input, name }: LlmTool): ToolDefinition {
  return { description, inputSchema: _.omit(z.toJSONSchema(input, { io: 'input' }), '$schema'), name };
}

/**
 * Streams an answer whose model can call the tools of registry.ts. The model is asked again only when a call has a text
 * to give it (see LlmTool), at most `maxRounds` times. The last request offers no lookup, so the model has to answer.
 *
 * @param request - The first request, without its tools.
 * @param options.maxRounds - How many times the model can be asked again. 0 leaves only the actions.
 * @param options.signal - Aborted when nobody waits for the answer any more: no tool runs and no request leaves then.
 * @returns The text of every request, and the usage of each.
 */
export async function* streamWithTools(
  { streamChat }: ChatProvider,
  request: ChatRequest,
  context: ToolContext,
  { maxRounds, signal }: { maxRounds: number; signal?: AbortSignal | undefined },
): AsyncGenerator<TextEvent | UsageEvent> {
  const actions = TOOLS.filter(({ kind }) => kind === 'action');
  const tools = maxRounds > 0 ? TOOLS : actions;
  const rounds: NonNullable<ChatRequest['rounds']> = [];
  let hasText = false;

  for (let roundsLeft = maxRounds; ; roundsLeft -= 1) {
    signal?.throwIfAborted();
    const canAskAgain = roundsLeft > 0;
    const offeredTools = canAskAgain ? tools : actions;
    const events = streamChat({
      ...request,
      rounds: [...rounds],
      tools: tools.map(toDefinition),
      withheldTools: _.difference(tools, offeredTools).map(({ name }) => name),
    });
    let toolCalls: ToolCallsEvent | undefined;
    let startsParagraph = hasText;
    for await (const event of events) {
      if (event.type === 'toolCalls') {
        toolCalls = event;
        continue;
      }
      if (event.type === 'text') {
        // the text of the request before stopped at its calls, often without a line break
        if (startsParagraph) yield { text: '\n\n', type: 'text' };
        startsParagraph = false;
        hasText = true;
      }
      yield event;
    }
    if (!toolCalls) return;
    signal?.throwIfAborted();

    const replies: (string | undefined)[] = [];
    // one after the other: the order of the calls is the order of what they add to the answer
    for (const call of toolCalls.calls) replies.push(await runToolCall(call, offeredTools, context));
    if (!canAskAgain || replies.every((reply) => reply === undefined)) return;
    rounds.push({
      results: toolCalls.calls.map(({ id }, index) => ({ callId: id, text: replies[index] ?? 'Done.' })),
      turn: toolCalls.turn,
    });
  }
}
