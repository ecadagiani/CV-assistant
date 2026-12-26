/** Anthropic adapter: Claude chat with the official SDK. Anthropic has no embeddings API. */
/* eslint-disable @typescript-eslint/naming-convention -- the Anthropic API fields are snake_case */
import Anthropic from '@anthropic-ai/sdk';

import type { ChatEvent, ChatProvider, ChatRequest, ReasoningEffort, ToolDefinition } from './types.ts';

import { ANTHROPIC_API_KEY } from '../../../config.ts';
import { parseToolInput } from './toolInput.ts';

// the answers are short, but thinking tokens count in max_tokens too
const MAX_TOKENS = 16_000;

type AnthropicEffort = 'high' | 'low' | 'max' | 'medium' | 'xhigh';

let client: Anthropic | undefined;

/** The client, created on first use: the API starts without ANTHROPIC_API_KEY when no setting names Anthropic. */
export function getAnthropicClient(): Anthropic {
  client ??= new Anthropic({ apiKey: ANTHROPIC_API_KEY ?? null });
  return client;
}

/** Claude's effort goes from low to max: none and minimal, which only OpenAI models know, become low. */
function toAnthropicEffort(effort: ReasoningEffort): AnthropicEffort {
  return effort === 'none' || effort === 'minimal' ? 'low' : effort;
}

/** The system message that takes back some of the tools, when the request withholds some but not all. */
function toWithdrawal(tools: ToolDefinition[], withheldTools: string[]): Anthropic.Beta.BetaMessageParam[] {
  if (withheldTools.length === 0 || withheldTools.length === tools.length) return [];
  const content = withheldTools.map((name) => ({
    tool: { name, type: 'tool_reference' as const },
    type: 'tool_removal' as const,
  }));
  return [{ content, role: 'system' }];
}

function toMessages({
  messages,
  rounds = [],
  tools = [],
  withheldTools = [],
}: ChatRequest): Anthropic.Beta.BetaMessageParam[] {
  return [
    // the API rejects a blank text block, the OpenAI API accepts it
    ...messages.filter(({ content }) => content.trim() !== ''),
    ...rounds.flatMap(({ results, turn, withheldTools: withheldThen = [] }) => [
      // the message that withheld these tools in that round, repeated before the turn that followed it
      ...toWithdrawal(tools, withheldThen),
      {
        // the content of an earlier message of this adapter, thinking blocks included, without the blank text that a
        // model can write before its calls
        content: (turn as Anthropic.Beta.BetaContentBlockParam[]).filter(
          (block) => block.type !== 'text' || block.text.trim() !== '',
        ),
        role: 'assistant' as const,
      },
      {
        content: results.map(({ callId, text }) => ({
          content: text,
          tool_use_id: callId,
          type: 'tool_result' as const,
        })),
        role: 'user' as const,
      },
    ]),
    ...toWithdrawal(tools, withheldTools),
  ];
}

/**
 * The messages and the tools. Claude ties its thinking to all that came before it, so `tools` never changes during an
 * answer, and a system message stays where it was sent. A tool is withheld by `tool_choice` when all are, otherwise by
 * a system message (`toWithdrawal`), a beta that only the models taking system messages in a conversation accept:
 * Sonnet 5.5 and 5.6, Haiku 5.5, and Opus from 4.8, among others.
 * https://platform.claude.com/docs/en/build-with-claude/preserved-thinking/change-tools-or-instructions
 * https://platform.claude.com/docs/en/build-with-claude/mid-conversation-system-messages
 */
function toConversation(request: ChatRequest) {
  const { tools = [], withheldTools = [] } = request;
  const messages = toMessages(request);
  if (tools.length === 0) return { messages };
  return {
    messages,
    tools: tools.map(({ description, inputSchema, name }) => ({
      description,
      input_schema: { ...inputSchema, type: 'object' as const },
      name,
    })),
    ...(messages.some(({ role }) => role === 'system') && { betas: ['inline-tools-2026-09-15'] }),
    ...(withheldTools.length === tools.length && { tool_choice: { type: 'none' as const } }),
  };
}

async function* streamChat(request: ChatRequest, signal?: AbortSignal): AsyncGenerator<ChatEvent> {
  const { model, reasoningEffort, system, userId } = request;
  const stream = getAnthropicClient().beta.messages.stream(
    {
      max_tokens: MAX_TOKENS,
      metadata: { user_id: userId },
      model,
      ...(reasoningEffort && { output_config: { effort: toAnthropicEffort(reasoningEffort) } }),
      system,
      ...toConversation(request),
    },
    { signal },
  );
  // the JSON of each call, by index of its block: the SDK repairs a truncated one instead of reporting it
  const inputs: Record<number, string> = {};
  for await (const event of stream) {
    if (event.type !== 'content_block_delta') continue;
    if (event.delta.type === 'text_delta') yield { text: event.delta.text, type: 'text' };
    if (event.delta.type === 'input_json_delta') {
      inputs[event.index] = (inputs[event.index] ?? '') + event.delta.partial_json;
    }
  }
  const { content, usage } = await stream.finalMessage();
  const calls = content.flatMap((block, index) =>
    block.type === 'tool_use' ? [{ id: block.id, input: parseToolInput(inputs[index] ?? ''), name: block.name }] : [],
  );
  if (calls.length > 0) yield { calls, turn: content, type: 'toolCalls' };
  // input_tokens leaves out the cached part of the prompt
  const inputTokens =
    usage.input_tokens + (usage.cache_creation_input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0);
  yield {
    type: 'usage',
    usage: { inputTokens, outputTokens: usage.output_tokens, totalTokens: inputTokens + usage.output_tokens },
  };
}

export const anthropicProvider: ChatProvider = { streamChat };
