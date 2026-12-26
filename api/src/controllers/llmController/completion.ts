import _ from 'lodash';

import type { PreviousExchange } from './history.ts';
import type { ChatUsage, PromptMessage } from './providers/types.ts';
import type { ToolContext } from './tools/types.ts';

import { logInfo } from '../../utils/logger.ts';
import { getSettings } from '../settingController/index.ts';
import { getChatProvider, parseModelId, parseReasoningEffort } from './providers/index.ts';
import { streamWithTools } from './tools/index.ts';

/** The whole text so far, after each piece of it. The last item gives it once more, with the tokens of every request. */
export type LlmStreamItem = { isDone: false; text: string } | { isDone: true; text: string; totalTokens: number };

type CompletionRequest = {
  /** Oldest first. */
  history: PreviousExchange[];
  /** A provider:model id. */
  model: string;
  /** The system prompt (see createPrompt). */
  prompt: string;
  question: string;
  signal?: AbortSignal | undefined;
  toolContext: ToolContext;
  userId: string;
};

/** Streams the answer of the LLM to a question, over as many requests as its tools need. */
export async function* streamCompletion({
  history,
  model: modelId,
  prompt,
  question,
  signal,
  toolContext,
  userId,
}: CompletionRequest): AsyncGenerator<LlmStreamItem> {
  const { model, provider } = parseModelId(modelId);
  const settings = await getSettings('LLM_REASONING_EFFORT', 'LLM_TOOL_ROUNDS_MAX');
  const reasoningEffort = parseReasoningEffort(settings.LLM_REASONING_EFFORT);
  const { logContext } = toolContext;
  logInfo(logContext, 'LLM request', { model, provider, reasoningEffort: reasoningEffort ?? 'default' });

  const startedAt = Date.now();
  let firstTokenMs: number | undefined;
  let text = '';
  let usage: ChatUsage | undefined;
  const events = streamWithTools(
    getChatProvider(provider),
    {
      messages: [...history.flatMap(toPromptMessages), { content: question, role: 'user' }],
      model,
      ...(reasoningEffort && { reasoningEffort }),
      system: prompt,
      userId,
    },
    toolContext,
    { maxRounds: settings.LLM_TOOL_ROUNDS_MAX, signal },
  );
  for await (const event of events) {
    if (event.type === 'usage') {
      usage = addUsage(usage, event.usage);
    } else {
      firstTokenMs ??= Date.now() - startedAt;
      text += event.text;
      yield { isDone: false, text };
    }
  }
  const durationMs = Date.now() - startedAt;
  logInfo(logContext, 'LLM response', { durationMs, firstTokenMs, model, provider, ...usage });
  yield { isDone: true, text, totalTokens: usage?.totalTokens ?? 0 };
}

function toPromptMessages({ assistant, user }: PreviousExchange): PromptMessage[] {
  return [
    { content: user, role: 'user' },
    { content: assistant, role: 'assistant' },
  ];
}

function addUsage(total: ChatUsage | undefined, usage: ChatUsage): ChatUsage {
  return _.mergeWith({ ...total }, usage, (sum: number | undefined, value: number) => (sum ?? 0) + value);
}
