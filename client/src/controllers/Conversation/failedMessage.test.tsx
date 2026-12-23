import { act } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { LocalizedText } from '@cv-assistant/contract/payloads.ts';

import type { ChatMessage } from '../../store/messages.ts';

import { getStore, renderWithStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { onSendStreamSocket } from '../../chat/socket/onSendStreamSocket.ts';
import { RESPONSE_TYPE } from '../../constants/index.ts';
import i18n from '../../i18n/index.ts';
import { addMessageState, messagesState } from '../../store/messages.ts';
import Conversation from './index.tsx';

const CONVERSATION = <Conversation currentExchangeRef={null} ref={null} slotRef={null} />;

/** Makes every text throw while it renders, whatever it holds. */
const textChat = vi.hoisted(() => ({ isFailing: false }));

// a text that holds BROKEN throws while it renders
vi.mock('../../components/Markdown/index.tsx', () => ({
  default: ({ text }: { text: LocalizedText }) => {
    if (textChat.isFailing || typeof text !== 'string' || text.includes('BROKEN'))
      throw new Error('This text cannot render');
    return text;
  },
}));

const FALLBACK = 'This message cannot be displayed.';
const DATE = new Date(2026, 11, 7);

const textMessage = (id: string, content: string): ChatMessage => ({
  content,
  date: DATE,
  id,
  isOwn: false,
  type: RESPONSE_TYPE.TEXT_RESPONSE,
});

const llmMessage = (text: string): ChatMessage => ({
  content: { isVerified: false, text },
  date: DATE,
  id: 'streamed',
  isOwn: false,
  type: RESPONSE_TYPE.LLM_RESPONSE,
});

function receiveChunk(content: string): void {
  act(() => {
    onSendStreamSocket(getStore(), { content, isDone: false, messageId: 'streamed' });
  });
}

let consoleError: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  textChat.isFailing = false;
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('Conversation, when a message fails to render', () => {
  it('shows a sentence in its place, in the language of the chat, and keeps the other messages', async () => {
    const { container } = renderWithStore(CONVERSATION);

    setStoreValue(messagesState, [textMessage('1', 'Hello'), textMessage('2', 'BROKEN')]);
    setStoreValue(addMessageState, textMessage('3', 'How are you?'));

    expect(container.textContent).toContain(`Hello${FALLBACK}Assistant: How are you?`);
    expect(consoleError).toHaveBeenCalledTimes(1);

    await act(() => i18n.changeLanguage('fr'));
    expect(container.textContent).toContain('HelloCe message ne peut pas être affiché.Assistant\u00A0: How are you?');
  });

  it('shows a streamed message again as soon as a chunk renders', () => {
    const { container } = renderWithStore(CONVERSATION);
    setStoreValue(messagesState, [textMessage('1', 'Hello'), llmMessage('BROKEN')]);
    expect(container.textContent).toContain(FALLBACK);

    receiveChunk('A whole sentence');

    expect(container.textContent).not.toContain(FALLBACK);
    expect(container.textContent).toContain('HelloAssistant: A whole sentence');
  });

  it('reports a streamed message that fails at each chunk once, and shows the complete one that replaces it', () => {
    const { container } = renderWithStore(CONVERSATION);
    setStoreValue(messagesState, [llmMessage('Alex')]);

    for (const chunk of ['Alex BROKEN', 'Alex BROKEN is', 'Alex BROKEN is here']) receiveChunk(chunk);
    expect(container.textContent).toContain(FALLBACK);
    expect(consoleError).toHaveBeenCalledTimes(1);

    setStoreValue(addMessageState, llmMessage('Alex is here'));
    expect(container.textContent).toContain('Alex is here');
    expect(container.textContent).not.toContain(FALLBACK);
  });

  it('shows a message whose last text failed once, thanks to the chunk that repeats this text', () => {
    const { container } = renderWithStore(CONVERSATION);
    setStoreValue(messagesState, [llmMessage('Alex')]);
    textChat.isFailing = true;
    receiveChunk('Alex is here');
    expect(container.textContent).toContain(FALLBACK);
    textChat.isFailing = false;

    receiveChunk('Alex is here');
    // equal to the message shown: it changes nothing, so it would not bring the message back by itself
    setStoreValue(addMessageState, llmMessage('Alex is here'));

    expect(container.textContent).toContain('Alex is here');
    expect(container.textContent).not.toContain(FALLBACK);
  });
});
