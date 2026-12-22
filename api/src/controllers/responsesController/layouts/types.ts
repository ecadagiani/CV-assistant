/** Contract of the layouts, the answers that a text cannot give: one folder per layout, listed in registry.ts. */
import type { ChatInput } from '@cv-assistant/contract/payloads.ts';
import type { z } from 'zod';

import type { ChatResponse } from '../types.ts';

/**
 * `build` and `marker` are methods, not properties: only so does the registry accept layouts of other parameters.
 *
 * The messages and the semantic cache store the name of a layout and the values of its parameters: renaming one needs a
 * migration, or the answers that display it lose it.
 */
export type Layout<Schema extends z.ZodObject = z.ZodObject> = {
  /** The responses that show the layout, without any text around them. */
  build(parameters: z.output<Schema>, language: string | undefined): ChatResponse[];
  /** Tells the LLM what the layout shows and when to display it. */
  description: string;
  /** The form that the layout opens in place of the text field. */
  input?: () => ChatInput;
  /** What the LLM reads in the history in place of the layout. */
  marker(parameters: z.output<Schema>): string;
  /** Letters, digits and underscores: the tool of the LLM is `show_<name>`. */
  name: string;
  /** What the layout can show, as sets of known values and never as free text: the LLM fills them. */
  parameters: Schema;
};

/** A layout with the parameters it is displayed with. */
export type DisplayedLayout = { layout: Layout; parameters: Record<string, unknown> };

/** Declares a layout, whose `build` and `marker` receive the parameters as its schema types them. */
export function defineLayout<Schema extends z.ZodObject>(layout: Layout<Schema>): Layout<Schema> {
  return layout;
}
