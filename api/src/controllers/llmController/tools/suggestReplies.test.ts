/** suggest_replies, called as the model calls it: what stays of its replies. */
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { PAYLOADS } from '#resources/constants/payloads.ts';
import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { fakeContext } from '../../../../test/helpers/fakeTools.ts';
import { runToolCall } from './runToolCall.ts';
import { getSuggestedReplies, suggestReplies } from './suggestReplies.ts';

/** Runs these calls on one answer, and returns its message. */
async function suggest(...inputs: unknown[]) {
  const context = fakeContext({ responseId: RESPONSE_ID.R_LLM });
  for (const input of inputs) {
    await runToolCall({ id: 'call', input, name: suggestReplies.name }, [suggestReplies], context);
  }
  return context.message;
}

describe('suggest_replies', () => {
  it('tells the LLM that the contact button is always there, and offers no button that opens it', () => {
    expect(suggestReplies.description).toContain('never propose a reply about contacting Eden');
    const schema = JSON.stringify(z.toJSONSchema(suggestReplies.input, { io: 'input' }));
    expect(schema).toContain('"SOCIAL_LINKS"');
    expect(schema).not.toMatch(/contact/i);
  });

  it('keeps a button by its key and a question by its text', async () => {
    const replies = [{ button: 'SKILLS' }, { text: 'Where did he study?' }];

    expect(getSuggestedReplies(await suggest({ replies }))).toStrictEqual(replies);
  });

  it.each([
    ['a key that no button has', { button: 'FREE_MONEY' }],
    ['a key of every object', { button: 'constructor' }],
    ['the payload of a button in place of its key', { button: PAYLOADS.PDF_CV }],
    ['the contact button', { button: 'CONTACT_SIMPLE' }],
    ['a payload next to a key', { button: 'SKILLS', payload: PAYLOADS.PRIVACY_POLICY }],
    ['a payload next to a text', { payload: PAYLOADS.PRIVACY_POLICY, text: 'Restart' }],
    ['a blank text', { text: ' \n ' }],
    ['a text made of tags only', { text: '<b></b>' }],
    ['a text that hides a tag', { text: '&lt;img src=x&gt;' }],
    ['a text too long for a button', { text: 'a'.repeat(61) }],
    ['a reply that is no object', 'SKILLS'],
  ])('leaves out %s, and keeps the other reply', async (_case, invalid) => {
    const message = await suggest({ replies: [invalid, { button: 'HOBBIES' }] });

    expect(getSuggestedReplies(message)).toStrictEqual([{ button: 'HOBBIES' }]);
    expect(message.toolCalls).toStrictEqual([{ input: { replies: [{ button: 'HOBBIES' }] }, name: 'suggest_replies' }]);
  });

  it('turns a text into plain text, on one line', async () => {
    const message = await suggest({ replies: [{ text: ' <b>C++</b> &\n  <script>alert(1)</script>Rust? ' }] });

    expect(getSuggestedReplies(message)).toStrictEqual([{ text: 'C++ & Rust?' }]);
  });

  it('counts the last call only', async () => {
    const message = await suggest({ replies: [{ button: 'SKILLS' }] }, { replies: [{ button: 'HOBBIES' }] });

    expect(getSuggestedReplies(message)).toStrictEqual([{ button: 'HOBBIES' }]);
  });
});

describe('getSuggestedReplies', () => {
  it('gives none without a call, or under the answer that replaced the one of the LLM', async () => {
    const { toolCalls } = await suggest({ replies: [{ button: 'SKILLS' }] });

    expect(getSuggestedReplies({ responseId: RESPONSE_ID.R_LLM, toolCalls: [] })).toStrictEqual([]);
    expect(getSuggestedReplies({ responseId: RESPONSE_ID.R_LLM_TIMEOUT, toolCalls })).toStrictEqual([]);
  });
});
