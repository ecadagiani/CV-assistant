/** The tools of the LLM, the same for every provider: what a request offers, and the rounds of calls of an answer. */
import _ from 'lodash';
import { z } from 'zod';

import type {
  ChatProvider,
  ChatRequest,
  TextEvent,
  ToolCallsEvent,
  ToolDefinition,
  ToolRound,
  UsageEvent,
} from '../providers/types.ts';
import type { LlmTool, ToolContext } from './types.ts';

import { TOOLS } from './registry.ts';
import { runToolCall } from './runToolCall.ts';

/**
 * Ends the results of a turn without a lookup that leaves the answer without text: a model told only `Done.` can stop
 * there.
 */
export const TEXT_MISSING = 'The visitor has received no text yet: write your answer to their question now.';

function toDefinition({ description, input, name }: LlmTool): ToolDefinition {
  return { description, inputSchema: _.omit(z.toJSONSchema(input, { io: 'input' }), '$schema'), name };
}

/**
 * Streams an answer whose model can call the tools of registry.ts. After a turn with calls, the model is asked again
 * when one of them is a lookup, or when the answer has no text yet, whatever was called: at most `maxRounds` times. The
 * last of these requests offers no lookup.
 *
 * An answer must have a text: when these requests end without any, one closing request follows, beyond `maxRounds`,
 * that withholds every tool, so that the model can only write. It is never repeated: an answer ends without text only
 * if the model writes none there either. When a turn without a lookup leaves the answer without text, its last result
 * tells the model to write (TEXT_MISSING).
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
  const rounds: ToolRound[] = [];
  let hasText = false;
  let isClosing = false;

  for (let roundsLeft = maxRounds; ; roundsLeft -= 1) {
    signal?.throwIfAborted();
    const canAskAgain = roundsLeft > 0;
    const allowedTools = canAskAgain ? tools : actions;
    const offeredTools = isClosing ? [] : allowedTools;
    const withheldTools = _.difference(tools, offeredTools).map(({ name }) => name);
    const events = streamChat({ ...request, rounds: [...rounds], tools: tools.map(toDefinition), withheldTools });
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
        // some models write a line break before their calls
        hasText ||= event.text.trim() !== '';
      }
      yield event;
    }
    if (isClosing || (hasText && !toolCalls)) return;
    signal?.throwIfAborted();

    let hasLookup = false;
    if (toolCalls) {
      const results: ToolRound['results'] = [];
      // one after the other: the order of the calls is the order of what they add to the answer
      for (const call of toolCalls.calls) {
        const reply = await runToolCall(call, offeredTools, context);
        results.push({ callId: call.id, text: reply.text });
        hasLookup ||= reply.needsAnswer;
      }
      const lastResult = results.at(-1);
      if (lastResult && !hasText && !hasLookup) lastResult.text += `\n${TEXT_MISSING}`;
      rounds.push({ results, turn: toolCalls.turn, ...(withheldTools.length > 0 && { withheldTools }) });
    }
    if (hasText && !(canAskAgain && hasLookup)) return;
    // no text, and no other request allowed or nothing to give back to the model
    isClosing = !hasText && !(canAskAgain && toolCalls);
  }
}
