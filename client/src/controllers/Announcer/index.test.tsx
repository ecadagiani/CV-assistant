/** What a screen reader says of a conversation, played with the server. */
import { act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ChatMessage } from '../../store/messages.ts';

import { fakeSocket } from '../../../test/helpers/fakeSocket.ts';
import {
  ask,
  historyQuestion,
  llmMessage,
  openGreetedConversation,
  serveConversation,
  textMessage,
} from '../../../test/helpers/openedConversation.ts';
import { SERVER_MESSAGES } from '../../../test/helpers/serverPayloads.ts';
import { getStore, renderWithStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { leaveConversation, openConversation } from '../../chat/socket/conversation.ts';
import { UNREADABLE } from '../../constants/index.ts';
import { answerState } from '../../store/chat.ts';
import { messagesState } from '../../store/messages.ts';
import Announcer from './index.tsx';

vi.mock('../../services/api.ts');

let region: Element;
const receive = (event: string, payload: unknown) => act(() => fakeSocket.receive(event, payload));
const passTime = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};
const said = () => [...region.children].map(({ textContent }) => textContent);

beforeEach(() => {
  const { container } = renderWithStore(<Announcer />);
  region = container.querySelector('[aria-live="polite"]') ?? container;
});

afterEach(() => {
  leaveConversation();
  vi.useRealTimers();
});

describe('Announcer', () => {
  it('says a streamed answer once, as plain text, when its last piece comes', async () => {
    await openGreetedConversation(getStore());
    expect(said()).toStrictEqual(['Hello, I am the assistant of Alex.']);
    ask('Where is the harbor?');
    expect(said()).toStrictEqual([]);

    const changes = vi.fn();
    const observer = new MutationObserver(changes);
    observer.observe(region, { characterData: true, childList: true, subtree: true });
    await receive('send_responses', { buttons: [], keepWaiting: true, responses: [llmMessage('answer', '')] });
    for (const content of ['The', 'The **harbor**', 'The **harbor** is'])
      await receive('send_stream', { content, isDone: false, messageId: 'answer' });
    expect(changes).not.toHaveBeenCalled();

    await receive('send_stream', { content: 'The **harbor** is open.', isDone: true, messageId: 'answer' });
    expect(said()).toStrictEqual(['The harbor is open.']);
    await receive('send_responses', {
      completesResponseId: 'answer',
      responses: [llmMessage('answer', 'The **harbor** is open.')],
    });
    await Promise.resolve();

    expect(said()).toStrictEqual(['The harbor is open.']);
    expect(changes).toHaveBeenCalledTimes(1);
    observer.disconnect();
  });

  it('says a text again, whole, when its end comes after a silence that gave it for finished', async () => {
    await openGreetedConversation(getStore());
    ask('Where is the harbor?');
    await receive('send_responses', { buttons: [], keepWaiting: true, responses: [llmMessage('answer', '')] });
    await receive('send_stream', { content: 'Behind the', isDone: false, messageId: 'answer' });
    setStoreValue(answerState, 'missing');
    expect(said()).toStrictEqual(['Behind the']);
    const [cutText] = region.children;

    await receive('send_stream', { content: 'Behind the lighthouse.', isDone: true, messageId: 'answer' });

    expect(said()).toStrictEqual(['Behind the lighthouse.']);
    // only an added element is said, not a text that changes
    expect(region.firstElementChild).not.toBe(cutText);
  });

  it('says that an answer is on its way after one second, then that none came', async () => {
    await openGreetedConversation(getStore());
    vi.useFakeTimers();
    ask('Where is the harbor?');
    passTime(999);
    expect(said()).toStrictEqual([]);
    passTime(1);
    expect(said()).toStrictEqual(['One moment.']);

    setStoreValue(answerState, 'missing');
    expect(said()).toStrictEqual(['No answer. You can ask again.']);
  });

  it('says nothing of the history of a visitor who comes back', async () => {
    serveConversation('conversation-1', [historyQuestion('Where is the harbor?'), textMessage('old', 'In the fog.')]);
    await act(() => openConversation(getStore()));

    expect(getStore().get(messagesState)).toHaveLength(2);
    expect(said()).toStrictEqual([]);
  });

  it('gives the layouts their name, and says that a message cannot be displayed', () => {
    const { EVENT, FILE, IMAGE, SKILLS, TEXT_WITH_IMAGE, TIMELINE } = SERVER_MESSAGES;
    const unreadable = { date: EVENT.date, id: 'unreadable', type: UNREADABLE };
    const answers = [EVENT, FILE, IMAGE, SKILLS, TEXT_WITH_IMAGE, TIMELINE, unreadable];
    setStoreValue(
      messagesState,
      answers.map((answer) => ({ ...answer, date: new Date(answer.date), isOwn: false }) as ChatMessage),
    );

    expect(said()).toStrictEqual([
      EVENT.content.title,
      `File: ${FILE.content.name}`,
      `Picture: ${IMAGE.content.alt}`,
      'Skills',
      TEXT_WITH_IMAGE.content.text,
      `Career, ${String(TIMELINE.content.events.length)} steps`,
      'This message cannot be displayed.',
    ]);
  });

  it('reads the signs of the text that the LLM wrote, and a tag as a text', async () => {
    await openGreetedConversation(getStore());
    ask('How do I draw a harbor?');
    await receive('send_responses', { responses: [llmMessage('answer', 'Write `&lt;hr&gt;`, &lt;b&gt; &amp; "co".')] });

    expect(said()).toStrictEqual(['Write <hr>, <b> & "co".']);
    expect(region.querySelector('hr, b')).toBeNull();
  });

  it('reads the words of a link, not its address', () => {
    setStoreValue(messagesState, [
      {
        ...textMessage('text', 'See :intent-link[the boats]{input="Boats"} on [the map](https://example.test).'),
        date: new Date(),
        isOwn: false,
      } as ChatMessage,
    ]);
    expect(said()).toStrictEqual(['See the boats on the map.']);
  });
});
