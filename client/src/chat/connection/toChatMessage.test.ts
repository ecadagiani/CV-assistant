import { describe, expect, it } from 'vitest';

import { serverLlmText } from '../../../test/helpers/textMessages';
import { toChatMessage } from './toChatMessage';

describe('toChatMessage', () => {
  it('should keep the content of a message, with its date and its author', () => {
    expect(
      toChatMessage({
        content: 'Hello',
        date: '2026-12-07T10:00:00.000Z',
        id: 'greeting',
        noDelay: true,
        type: 'TEXT_RESPONSE',
      }),
    ).toStrictEqual({
      content: 'Hello',
      date: new Date('2026-12-07T10:00:00.000Z'),
      id: 'greeting',
      isOwn: false,
      type: 'TEXT_RESPONSE',
    });
  });

  it('should tell the messages of the visitor from the others', () => {
    expect(
      toChatMessage({
        content: { content: { text: 'Hi' }, type: 'DEFAULT' },
        date: '2026-12-07T10:00:00.000Z',
        id: 'question',
        isUser: true,
        type: 'USER_MESSAGE',
      }),
    ).toHaveProperty('isOwn', true);
  });

  it('should give back the text that the LLM wrote when the server had escaped it', () => {
    expect(toChatMessage(serverLlmText('a1', 'Fish &amp; `Promise&lt;Boat&gt;`'))).toHaveProperty(
      'content.text',
      'Fish & `Promise<Boat>`',
    );
  });
});
