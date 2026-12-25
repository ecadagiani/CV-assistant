/** The tools that display a layout under the text of the LLM: one per layout, made from its declaration. */
import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { Message } from '../../../models/message/index.ts';
import type { DisplayedLayout, Layout } from '../../responsesController/layouts/types.ts';
import type { ChatResponse } from '../../responsesController/types.ts';

import { logError } from '../../../utils/logger.ts';
import { LAYOUTS } from '../../responsesController/layouts/registry.ts';
import { defineTool } from './types.ts';

/** How many layouts one answer can display. */
const LAYOUTS_MAX = 2;

const TOOL_PREFIX = 'show_';

/** One tool per layout of the registry, whose input is the parameters of the layout. */
export const DISPLAY_TOOLS = LAYOUTS.map((layout) =>
  defineTool({
    description: `${layout.description} It appears under your text: write a sentence that introduces it first.`,
    inputSchema: layout.parametersSchema,
    kind: 'action',
    name: toToolName(layout),
    run(_parameters, { toolTrace }) {
      const displayed = readLayouts(toolTrace.toolCalls);
      if (displayed.some((other) => other.layout === layout)) return 'the answer already displays it.';
      if (displayed.length >= LAYOUTS_MAX) return `an answer displays at most ${String(LAYOUTS_MAX)} of them.`;
      return undefined;
    },
  }),
);

/** The responses that show the layouts of a message, in its language. */
export function buildDisplayedLayouts(message: Pick<Message, 'language' | 'responseId' | 'toolCalls'>): ChatResponse[] {
  return getDisplayedLayouts(message).flatMap(({ layout, parameters }) => layout.build(parameters, message.language));
}

/** The layouts under the answer of the LLM, in order. None when another answer took its place (timeout, error). */
export function getDisplayedLayouts({
  responseId,
  toolCalls,
}: Pick<Message, 'responseId' | 'toolCalls'>): DisplayedLayout[] {
  return responseId === RESPONSE_ID.R_LLM ? readLayouts(toolCalls) : [];
}

/** Leaves out, with a log, the stored calls whose layout or values are gone from the code or the resources. */
function readLayouts(toolCalls: Message['toolCalls']): DisplayedLayout[] {
  return toolCalls
    .filter(({ name }) => name?.startsWith(TOOL_PREFIX))
    .flatMap(({ input, name }) => {
      const layout = LAYOUTS.find((candidate) => toToolName(candidate) === name);
      // Mongoose does not store an empty object: the input of a layout without parameters comes back undefined
      const parsed = layout?.parametersSchema.safeParse(input ?? {});
      if (layout && parsed?.success) return [{ layout, parameters: parsed.data }];
      logError({}, 'LLM layout left out: the stored call no longer matches a layout', { input, name });
      return [];
    });
}

function toToolName({ name }: Layout): string {
  return `${TOOL_PREFIX}${name}`;
}
