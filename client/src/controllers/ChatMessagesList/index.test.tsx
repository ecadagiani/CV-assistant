import { describe, expect, it } from 'vitest';

import type { ChatMessage } from '../../store/messages.ts';

import { SERVER_MESSAGES } from '../../../test/helpers/serverPayloads.ts';
import { renderWithStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { parseServerResponses } from '../../services/serverSchemas.ts';
import { messagesState } from '../../store/messages.ts';
import ChatMessagesList from './index.tsx';

/** One message of each response type, as the socket handler stores them. */
function storedMessages(): ChatMessage[] {
  const parsed = parseServerResponses({ responses: Object.values(SERVER_MESSAGES) });
  if (!parsed) throw new TypeError('The server payloads of the tests are not valid');
  return parsed.responses.map(({ date, isUser, noDelay, noScroll, ...body }) => ({
    ...body,
    date: new Date(date),
    isOwn: isUser ?? false,
  }));
}

describe('ChatMessagesList', () => {
  it('shows a message of each response type', () => {
    const { container } = renderWithStore(<ChatMessagesList />);
    setStoreValue(messagesState, storedMessages());

    const text = container.textContent;
    const imageAlts = [...container.querySelectorAll('img')].map((image) => image.alt);

    // EVENT and TIMELINE
    expect(text).toContain(SERVER_MESSAGES.EVENT.content.title);
    expect(container.querySelector('[data-month]')).not.toBeNull();
    // FILE
    expect(text).toContain(SERVER_MESSAGES.FILE.content.name);
    // IMAGE and TEXT_WITH_IMAGE
    expect(imageAlts).toContain(SERVER_MESSAGES.IMAGE.content.alt);
    expect(imageAlts).toContain(SERVER_MESSAGES.TEXT_WITH_IMAGE.content.pictureAlt);
    expect(text).toContain(SERVER_MESSAGES.TEXT_WITH_IMAGE.content.text);
    // LLM_RESPONSE, TEXT_RESPONSE and USER_MESSAGE
    expect(text).toContain(SERVER_MESSAGES.LLM_RESPONSE.content.text);
    expect(text).toContain(SERVER_MESSAGES.TEXT_RESPONSE.content);
    expect(text).toContain(SERVER_MESSAGES.USER_MESSAGE.content.content.text);
    // SKILLS
    expect(container.querySelector('.swiper')).not.toBeNull();
  });
});
