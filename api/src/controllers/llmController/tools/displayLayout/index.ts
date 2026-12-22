/** The tools that display a layout under the text of the LLM: one per layout, made from its declaration. */
import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { Message } from '../../../../models/message/index.ts';
import type { Layout } from '../../../responsesController/layouts/types.ts';
import type { ChatResponse } from '../../../responsesController/types.ts';

import { logError } from '../../../../utils/logger/index.ts';
import { LAYOUTS } from '../../../responsesController/layouts/registry.ts';
import { defineTool } from '../types.ts';

/** How many layouts one answer can display. */
export const LAYOUTS_MAX = 2;

const TOOL_PREFIX = 'show_';
const toToolName = ({ name }: Layout) => `${TOOL_PREFIX}${name}`;

/** One tool per layout of the registry, whose input is the parameters of the layout. */
export const DISPLAY_TOOLS = LAYOUTS.map((layout) =>
  defineTool({
    description: `${layout.description} It appears under your text: write a sentence that introduces it first.`,
    input: layout.parameters,
    kind: 'action',
    name: toToolName(layout),
    run(_parameters, { message }) {
      const displayed = getDisplayedLayouts(message);
      if (displayed.some((other) => other.layout === layout)) return 'the answer already displays it.';
      if (displayed.length >= LAYOUTS_MAX) return `an answer displays at most ${String(LAYOUTS_MAX)} of them.`;
      return undefined;
    },
  }),
);

type DisplayedLayout = { layout: Layout; parameters: Record<string, unknown> };

/**
 * The layouts that the LLM displays under its answer, in order, read from the calls recorded on the message. None when
 * another answer took its place (timeout, error). A layout or a value that the code or the resources no longer hold is
 * left out, and logged.
 */
export function getDisplayedLayouts({
  responseId,
  toolCalls,
}: Pick<Message, 'responseId' | 'toolCalls'>): DisplayedLayout[] {
  if (responseId !== RESPONSE_ID.R_LLM) return [];
  return toolCalls
    .filter(({ name }) => name?.startsWith(TOOL_PREFIX))
    .flatMap(({ input, name }) => {
      const layout = LAYOUTS.find((candidate) => toToolName(candidate) === name);
      // Mongoose does not store an empty object: the input of a layout without parameters comes back undefined
      const parsed = layout?.parameters.safeParse(input ?? {});
      if (layout && parsed?.success) return [{ layout, parameters: parsed.data }];
      void logError({}, 'LLM layout left out: the stored call no longer matches a layout', { input, name });
      return [];
    });
}

/** The responses that show these layouts, in the language of the message. */
export function buildDisplayedLayouts(message: Pick<Message, 'language' | 'responseId' | 'toolCalls'>): ChatResponse[] {
  return getDisplayedLayouts(message).flatMap(({ layout, parameters }) => layout.build(parameters, message.language));
}
