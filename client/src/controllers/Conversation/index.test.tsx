import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { ChatMessage } from '../../store/messages.ts';

import { fakeSocket } from '../../../test/helpers/fakeSocket.ts';
import { SERVER_MESSAGES } from '../../../test/helpers/serverPayloads.ts';
import { getStore, getStoreValue, renderWithStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { onSendResponseSocket } from '../../chat/socket/onSendResponseSocket.ts';
import { toChatMessage } from '../../chat/socket/toChatMessage.ts';
import { INPUT_TYPE, RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../../constants/index.ts';
import { parseServerResponses } from '../../services/serverSchemas.ts';
import { showAllConversationsState } from '../../store/chat.ts';
import { defaultInputValueState, inputTypeState } from '../../store/input.ts';
import { messagesState } from '../../store/messages.ts';
import Conversation from './index.tsx';

const CONVERSATION = <Conversation currentExchangeRef={null} ref={null} slotRef={null} />;

/** These messages of the server, or one of each response type, as the socket handler stores them. */
function storedMessages(responses: unknown[] = Object.values(SERVER_MESSAGES)): ChatMessage[] {
  const parsed = parseServerResponses({ responses });
  if (!parsed) throw new TypeError('The server payloads of the tests are not valid');
  return parsed.responses.map((response) => toChatMessage(response));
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
  it('shows a message of each response type', async () => {
    const { container } = renderWithStore(CONVERSATION);
    setStoreValue(messagesState, storedMessages());

    // TIMELINE and EVENT
    expect(await screen.findByRole('region', { name: 'Career, most recent first' })).toBeDefined();
    const text = container.textContent;
    expect(text).toContain(SERVER_MESSAGES.EVENT.content.title);
    // FILE
    expect(text).toContain(SERVER_MESSAGES.FILE.content.name);
    // IMAGE and TEXT_WITH_IMAGE
    for (const alt of [SERVER_MESSAGES.IMAGE.content.alt, SERVER_MESSAGES.TEXT_WITH_IMAGE.content.pictureAlt])
      expect(screen.getByRole('button', { name: `${alt}, enlarge` })).toBeDefined();
    expect(text).toContain(SERVER_MESSAGES.TEXT_WITH_IMAGE.content.text);
    // LLM_RESPONSE, TEXT_RESPONSE and USER_MESSAGE
    expect(text).toContain(SERVER_MESSAGES.LLM_RESPONSE.content.text);
    expect(text).toContain(SERVER_MESSAGES.TEXT_RESPONSE.content);
    expect(text).toContain(SERVER_MESSAGES.USER_MESSAGE.content.content.text);
    // SKILLS
    expect(screen.getByRole('button', { name: 'JavaScript, 5 out of 5' })).toBeDefined();
  });

  it('keeps the place of a message that the client cannot read, and says it', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { TEXT_RESPONSE, USER_MESSAGE } = SERVER_MESSAGES;
    const { container } = renderWithStore(CONVERSATION);
    setStoreValue(
      messagesState,
      storedMessages([USER_MESSAGE, { ...TEXT_RESPONSE, content: 3, id: 'old' }, TEXT_RESPONSE]),
    );

    expect(container.textContent).toContain(`This message cannot be displayed.Assistant: ${TEXT_RESPONSE.content}`);
  });

  it('shows the HTML that the LLM wrote as text, and no link to a script', () => {
    const { LLM_RESPONSE } = SERVER_MESSAGES;
    const text = 'An <img src=x onerror=alert(1)>, [here](javascript:alert(1)).\n\n<script>alert(1)</script>';
    const { container } = renderWithStore(CONVERSATION);
    setStoreValue(messagesState, storedMessages([{ ...LLM_RESPONSE, content: { ...LLM_RESPONSE.content, text } }]));

    expect(container.textContent).toContain('An <img src=x onerror=alert(1)>, here.');
    expect(container.textContent).toContain('<script>alert(1)</script>');
    expect(container.querySelector('img, script, a')).toBeNull();
  });

  it('shows the text that the LLM wrote, from an old answer that the server escaped', () => {
    const { LLM_RESPONSE } = SERVER_MESSAGES;
    const text = 'Write `a &amp;&amp; b` in &lt;img src=x&gt;.\n\n&gt; ::iframe{src="&lt;x&gt;"}';
    const { container } = renderWithStore(CONVERSATION);
    setStoreValue(messagesState, storedMessages([{ ...LLM_RESPONSE, content: { ...LLM_RESPONSE.content, text } }]));

    expect(container.textContent).toContain('Write a && b in <img src=x>.');
    expect(container.querySelector('blockquote')?.textContent.trim()).toBe('::iframe{src="<x>"}');
    expect(container.querySelector('img, iframe')).toBeNull();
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

  it('gives a verified answer of the LLM no other button than the one that says its origin', () => {
    renderWithStore(CONVERSATION);
    const { LLM_RESPONSE } = SERVER_MESSAGES;
    const text = 'See :intent-link[the skills]{input="Show skills" payload=skills}';
    setStoreValue(messagesState, storedMessages([{ ...LLM_RESPONSE, content: { isVerified: true, text } }]));

    expect(screen.getAllByRole('button').map(({ textContent }) => textContent)).toStrictEqual([
      'Written by an AI, verified',
    ]);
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

  it('marks the start of each past conversation but the first', () => {
    renderWithStore(CONVERSATION);
    setStoreValue(messagesState, [
      CONVERSATION_START,
      textMessage('Hello'),
      { ...CONVERSATION_START, date: new Date(2026, 11, 8, 9, 5), id: 'initiate-2' },
      { ...textMessage('Hello again'), id: 'text-2' },
    ]);
    expect(screen.queryByRole('separator')).toBeNull();

    setStoreValue(showAllConversationsState, true);
    expect(screen.getAllByRole('separator').map(({ textContent }) => textContent)).toStrictEqual([
      'December 8, 2026, 9:05 AM',
    ]);
  });

  it('names an exchange after its question, in the language it was asked in', () => {
    renderWithStore(CONVERSATION);
    setStoreValue(
      messagesState,
      storedMessages().filter(({ id }) => id === 'user_message'),
    );

    expect(screen.getByRole('group', { name: 'You: Bonjour' }).lang).toBe('fr');
  });

  it('gives an exchange the language that the server answers in', async () => {
    renderWithStore(CONVERSATION);
    setStoreValue(messagesState, [
      {
        ...CONVERSATION_START,
        content: { content: { text: 'Où ?' }, language: 'en', type: USER_MESSAGE_TYPE.DEFAULT },
      },
    ]);
    expect(screen.getByRole('group').lang).toBe('en');

    const payload = { language: 'fr', responses: [{ ...SERVER_MESSAGES.TEXT_RESPONSE, noDelay: true }] };
    const { signal } = new AbortController();
    await act(() => onSendResponseSocket(getStore(), payload, { reopen: vi.fn(), restart: vi.fn(), signal }));

    expect(screen.getByRole('group').lang).toBe('fr');
  });

  it('can be read as a log, which announces nothing by itself', () => {
    renderWithStore(CONVERSATION);
    setStoreValue(messagesState, [textMessage('Hello')]);
    const log = screen.getByRole('log');
    expect(log.getAttribute('aria-live')).toBe('off');
    expect(log.textContent).toContain('Hello');
  });
});
