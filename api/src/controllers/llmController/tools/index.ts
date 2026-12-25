/** The rounds of an answer whose model calls tools, the same for every provider. */
import _ from 'lodash';
import { z } from 'zod';

import type {
  ChatProvider,
  ChatRequest,
  TextEvent,
  ToolCall,
  ToolCallsEvent,
  ToolDefinition,
  ToolRound,
  UsageEvent,
} from '../providers/types.ts';
import type { LlmTool, ToolContext } from './types.ts';

import { TOOLS } from './registry.ts';
import { runToolCall } from './runToolCall.ts';

/** Added to the results of a turn that leaves the answer without text: a model told only `Done.` can stop there. */
export const TEXT_MISSING = 'The visitor has received no text yet: write your answer to their question now.';

type RoundOptions = {
  /** How many times the model can be asked again. 0 leaves only the actions. */
  maxRounds: number;
  /** Once aborted, no tool runs and no request leaves. */
  signal?: AbortSignal | undefined;
};

/**
 * Streams the text of an answer and the usage of each request, while the model calls the tools of registry.ts. After a
 * turn with calls, the model is asked again when one of them is a lookup, or when the answer has no text yet: at most
 * `maxRounds` times, the last one without any lookup.
 *
 * An answer needs a text: when these requests end without any, one last request withholds every tool, so that the model
 * can only write.
 */
export async function* streamWithTools(
  { streamChat }: ChatProvider,
  request: ChatRequest,
  context: ToolContext,
  { maxRounds, signal }: RoundOptions,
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
    const events = streamChat(
      { ...request, rounds: [...rounds], tools: tools.map(toDefinition), withheldTools },
      signal,
    );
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
    // before any return: the stream of OpenAI ends without error when it is aborted
    signal?.throwIfAborted();
    if (isClosing) return;

    const { hasLookup, results } = await runToolCalls(toolCalls?.calls ?? [], offeredTools, context);
    if (toolCalls) {
      const lastResult = results.at(-1);
      if (lastResult && !hasText && !hasLookup) lastResult.text += `\n${TEXT_MISSING}`;
      rounds.push({ results, turn: toolCalls.turn, ...(withheldTools.length > 0 && { withheldTools }) });
    }
    const hasMoreToDo = hasText ? hasLookup : toolCalls !== undefined;
    if (canAskAgain && hasMoreToDo) continue;
    if (hasText) return;
    isClosing = true; // one last request, without any tool
  }
}

type ToolReplies = { hasLookup: boolean; results: ToolRound['results'] };

/** Runs the calls one after the other: their order is the order of what they add to the answer. */
async function runToolCalls(
  calls: ToolCall[],
  offeredTools: readonly LlmTool[],
  context: ToolContext,
): Promise<ToolReplies> {
  const results: ToolRound['results'] = [];
  let hasLookup = false;
  for (const call of calls) {
    const { isLookup, text } = await runToolCall(call, offeredTools, context);
    results.push({ callId: call.id, text });
    hasLookup ||= isLookup;
  }
  return { hasLookup, results };
}

function toDefinition({ description, inputSchema, name }: LlmTool): ToolDefinition {
  return { description, inputSchema: _.omit(z.toJSONSchema(inputSchema, { io: 'input' }), '$schema'), name };
}
