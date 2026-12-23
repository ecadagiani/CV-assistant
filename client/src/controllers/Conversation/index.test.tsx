import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { ChatMessage } from '../../store/messages.ts';

import { fakeSocket } from '../../../test/helpers/fakeSocket.ts';
import { SERVER_MESSAGES } from '../../../test/helpers/serverPayloads.ts';
import { getStoreValue, renderWithStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { INPUT_TYPE, RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../../constants/index.ts';
import { parseServerResponses } from '../../services/serverSchemas.ts';
import { showAllConversationsState } from '../../store/chat.ts';
import { defaultInputValueState, inputTypeState } from '../../store/input.ts';
import { messagesState } from '../../store/messages.ts';
import Conversation from './index.tsx';

const CONVERSATION = <Conversation currentExchangeRef={null} ref={null} slotRef={null} />;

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

/** A message of the bot with this text, as the socket handler stores it. */
function textMessage(text: string): ChatMessage {
  return { content: text, date: new Date(2026, 11, 7), id: 'text', isOwn: false, type: RESPONSE_TYPE.TEXT_RESPONSE };
}

/** A message that starts a conversation, as the history stores it. */
const CONVERSATION_START: ChatMessage = {
  content: { type: USER_MESSAGE_TYPE.INITIATE },
  date: new Date(2026, 11, 7, 10, 30),
  id: 'initiate',
  isOwn: true,
  type: RESPONSE_TYPE.USER_MESSAGE,
};

describe('Conversation', () => {
  it('shows a message of each response type', () => {
    const { container } = renderWithStore(CONVERSATION);
    setStoreValue(messagesState, storedMessages());

    const text = container.textContent;
    const imageAlts = [...container.querySelectorAll('img')].map((image) => image.alt);

    // EVENT and TIMELINE
    expect(text).toContain(SERVER_MESSAGES.EVENT.content.title);
    expect(screen.getByRole('region', { name: 'Career, most recent first' })).toBeDefined();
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
    expect(screen.getByRole('button', { name: 'JavaScript, 5 out of 5' })).toBeDefined();
  });

  it('sends the input of an intent link, and empties the chat input', () => {
    renderWithStore(CONVERSATION);
    setStoreValue(defaultInputValueState, { payload: 'draft', value: 'A draft' });
    setStoreValue(inputTypeState, { data: {}, type: INPUT_TYPE.CONTACT_SIMPLE });
    setStoreValue(messagesState, [
      textMessage('See :intent-link[the skills]{input="Show skills" payload=skills autoSend=true}'),
    ]);

    fireEvent.click(screen.getByRole('button', { name: 'the skills' }));

    expect(fakeSocket.emittedPayloads('send_userMessage')).toStrictEqual([
      { content: { payload: 'skills', text: 'Show skills' }, language: 'en', type: USER_MESSAGE_TYPE.DEFAULT },
    ]);
    expect(getStoreValue(defaultInputValueState)).toStrictEqual({ payload: '', value: '' });
    expect(getStoreValue(inputTypeState)).toStrictEqual({ data: {}, type: INPUT_TYPE.DEFAULT });
  });

  it('puts the input of an intent link in the chat input when autoSend is false', () => {
    renderWithStore(CONVERSATION);
    setStoreValue(messagesState, [
      textMessage(':intent-link[experience]{input="Show experience" payload=experience autoSend=false}'),
    ]);

    fireEvent.click(screen.getByRole('button', { name: 'experience' }));

    expect(fakeSocket.emitted).toStrictEqual([]);
    expect(getStoreValue(defaultInputValueState)).toStrictEqual({ payload: 'experience', value: 'Show experience' });
  });

  it('marks the start of each conversation only when all conversations are shown', () => {
    const { container } = renderWithStore(CONVERSATION);
    setStoreValue(messagesState, [CONVERSATION_START]);
    const splitterText = CONVERSATION_START.date.toLocaleString('en', {
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      month: 'numeric',
    });
    expect(container.textContent).not.toContain(splitterText);

    setStoreValue(showAllConversationsState, true);
    expect(container.textContent).toContain(splitterText);
  });
});
