import _ from 'lodash';
import sanitizeHtml from 'sanitize-html';
import { z } from 'zod';

import { BUTTONS } from '#resources/constants/buttons.ts';
import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { Message } from '../../../../models/message/index.ts';

import { defineTool } from '../types.ts';

/** Over the length asked of the model, which counts characters badly. */
const TEXT_MAX_LENGTH = 60;

/** The contact button is on every answer, and is the only one about contact: the LLM never proposes it. */
const buttonKeys = _.without(Object.keys(BUTTONS), 'CONTACT_SIMPLE');

/** The text without its tags, on one line. */
function toPlainText(text: string): string {
  const withoutTags = sanitizeHtml(text, { allowedAttributes: {}, allowedTags: [] });
  return _.unescape(withoutTags).replaceAll(/\s+/g, ' ').trim();
}

const replySchema = z.union([
  z.strictObject({ button: z.enum(buttonKeys).describe('A prepared answer of the site, named by its key.') }),
  z.strictObject({
    text: z
      .string()
      .transform(toPlainText)
      // an escaped tag becomes a tag again in toPlainText: no text of a button needs one
      .pipe(
        z
          .string()
          .min(1)
          .max(TEXT_MAX_LENGTH)
          .regex(/^[^<>]*$/),
      )
      .describe('A question that the visitor could ask next, in plain text, under 40 characters.'),
  }),
]);

/** A button of the resources by its key, or a question that the LLM wrote: never a payload. */
export type SuggestedReply = z.output<typeof replySchema>;

const inputSchema = z.strictObject({
  replies: z
    // a reply that is not valid is left out alone: the others stay, and the server fills its place
    .array(replySchema.optional().catch(undefined))
    .transform((replies) => _.compact(replies))
    .describe('Exactly 2 replies, different from each other.'),
});

/** Proposes the replies that the visitor can click under the answer, next to the contact button. */
export const suggestReplies = defineTool({
  description:
    'Proposes 2 replies, shown as buttons under your answer: a click sends them in the name of the visitor. Call it once, after your text. A Contact button is always shown before them: never propose a reply about contacting Eden.',
  input: inputSchema,
  kind: 'action',
  name: 'suggest_replies',
  // nothing to refuse: of several calls, the last one counts
  run: () => undefined,
});

/** The replies that the LLM proposes under its answer. None when another answer took its place (timeout, error). */
export function getSuggestedReplies({
  responseId,
  toolCalls,
}: Pick<Message, 'responseId' | 'toolCalls'>): SuggestedReply[] {
  if (responseId !== RESPONSE_ID.R_LLM) return [];
  const lastCall = _.findLast(toolCalls, { name: suggestReplies.name });
  return inputSchema.safeParse(lastCall?.input).data?.replies ?? [];
}
