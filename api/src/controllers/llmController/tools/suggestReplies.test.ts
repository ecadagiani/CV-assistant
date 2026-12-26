import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { getSuggestedReplies, suggestReplies } from './suggestReplies.ts';

describe('suggest_replies', () => {
  it('should not offer the contact button, which is already under every answer', () => {
    const schema = JSON.stringify(z.toJSONSchema(suggestReplies.inputSchema, { io: 'input' }));

    expect(schema).toContain('"SOCIAL_LINKS"');
    expect(schema).not.toMatch(/contact/i);
  });
});

describe('getSuggestedReplies', () => {
  it('should give a button by its key and a question by its text', () => {
    const replies = getSuggestedReplies({
      responseId: 'R_LLM',
      toolCalls: [
        { input: { replies: [{ button: 'SKILLS' }, { text: 'Where did he study?' }] }, name: 'suggest_replies' },
      ],
    });

    expect(replies).toStrictEqual([{ button: 'SKILLS' }, { text: 'Where did he study?' }]);
  });

  it.each([
    ['a key that no button has', { button: 'FREE_MONEY' }],
    ['a key of every object', { button: 'constructor' }],
    ['the payload of a button instead of its key', { button: 'pdf_cv' }],
    ['the contact button', { button: 'CONTACT_SIMPLE' }],
    ['a payload next to a key', { button: 'SKILLS', payload: 'privacy_policy' }],
    ['a payload next to a text', { payload: 'privacy_policy', text: 'Restart' }],
    ['a blank text', { text: ' \n ' }],
    ['a text made only of tags', { text: '<b></b>' }],
    ['a text that hides a tag', { text: '&lt;img src=x&gt;' }],
    ['a text too long for a button', { text: 'a'.repeat(61) }],
    ['a reply that is not an object', 'SKILLS'],
  ])('should leave out %s, and keep the other reply', (_case, invalid) => {
    const replies = getSuggestedReplies({
      responseId: 'R_LLM',
      toolCalls: [{ input: { replies: [invalid, { button: 'HOBBIES' }] }, name: 'suggest_replies' }],
    });

    expect(replies).toStrictEqual([{ button: 'HOBBIES' }]);
  });

  it('should turn a text into plain text, on one line', () => {
    const text = ' <b>C++</b> &\n  <script>alert(1)</script>Rust? ';

    const replies = getSuggestedReplies({
      responseId: 'R_LLM',
      toolCalls: [{ input: { replies: [{ text }] }, name: 'suggest_replies' }],
    });

    expect(replies).toStrictEqual([{ text: 'C++ & Rust?' }]);
  });

  it('should count only the last call when the LLM suggests replies twice', () => {
    const replies = getSuggestedReplies({
      responseId: 'R_LLM',
      toolCalls: [
        { input: { replies: [{ button: 'SKILLS' }] }, name: 'suggest_replies' },
        { input: { replies: [{ button: 'HOBBIES' }] }, name: 'suggest_replies' },
      ],
    });

    expect(replies).toStrictEqual([{ button: 'HOBBIES' }]);
  });

  it('should give none when the LLM suggested none', () => {
    expect(getSuggestedReplies({ responseId: 'R_LLM', toolCalls: [] })).toStrictEqual([]);
  });

  it('should give none when another answer took the place of the one of the LLM', () => {
    const toolCalls = [{ input: { replies: [{ button: 'SKILLS' }] }, name: 'suggest_replies' }];

    expect(getSuggestedReplies({ responseId: 'R_LLM_TIMEOUT', toolCalls })).toStrictEqual([]);
  });
});
