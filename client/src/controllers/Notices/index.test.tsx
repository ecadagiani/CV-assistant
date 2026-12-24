import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { matchQueries } from '../../../test/helpers/matchMedia.ts';
import { getStoreValue, renderWithStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { ScrollChatContext, useCreateContextChatScroll } from '../../chat/scroll.ts';
import { openConversation } from '../../chat/socket/conversation.ts';
import { INPUT_TYPE, RESPONSE_TYPE, UNDO_DURATION, USER_MESSAGE_TYPE } from '../../constants/index.ts';
import { conversationIdState, incognitoState, userIdState } from '../../store/chat.ts';
import { connectionPhaseState } from '../../store/connection.ts';
import { EMPTY_CONVERSATION, undoableConversationState } from '../../store/conversation.ts';
import { contactInputValueState, defaultInputValueState, inputTypeState } from '../../store/input.ts';
import { addMessageState } from '../../store/messages.ts';
import { MEDIA } from '../../styles/breakpoints.ts';
import Conversation from '../Conversation/index.tsx';
import MessageForm from '../MessageForm/index.tsx';
import Notices from './index.tsx';

vi.mock('../../chat/socket/conversation.ts', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  openConversation: vi.fn(),
}));

const line = () => screen.getByRole('status');
const button = (name: string) => screen.getByRole('button', { name });
const typeLetters = (count: number) => {
  setStoreValue(defaultInputValueState, { value: 'a'.repeat(count) });
};

/** The line under a conversation that takes the focus as on the page. */
function ConversationAndNotices() {
  const { chatScroll, currentExchangeRef, messageListRef } = useCreateContextChatScroll();
  return (
    <ScrollChatContext value={chatScroll}>
      <Conversation currentExchangeRef={currentExchangeRef} ref={messageListRef} slotRef={null} />
      <Notices />
    </ScrollChatContext>
  );
}

describe('Notices', () => {
  it('says that the connection is lost, for as long as it is, in a line that is always in the page', () => {
    renderWithStore(<Notices />);
    expect(line().textContent).toBe('');

    setStoreValue(connectionPhaseState, 'lost');
    expect(line().textContent).toBe('Connection lost. Restoring it.');

    setStoreValue(connectionPhaseState, 'open');
    expect(line().textContent).toBe('');
  });

  it('counts the last characters, and lets a screen reader say three of the counts only', () => {
    renderWithStore(<Notices />);
    typeLetters(215);
    expect(line().textContent).toBe('');

    typeLetters(216);
    expect(line().textContent).toBe('40 characters left.');
    expect(line().getAttribute('aria-live')).toBeNull();

    typeLetters(217);
    expect(line().textContent).toBe('39 characters left.');
    expect(line().getAttribute('aria-live')).toBe('off');

    typeLetters(255);
    expect(line().textContent).toBe('1 character left.');
    typeLetters(256);
    expect(line().textContent).toBe('Limit reached: 256 characters.');
    expect(line().getAttribute('aria-live')).toBeNull();
  });

  it('opens the contact form again with the draft that it kept', () => {
    renderWithStore(<Notices />);
    setStoreValue(contactInputValueState, { body: 'Hello', email: '', name: '' });
    act(() => {
      setStoreValue(addMessageState, {
        content: { content: {}, language: 'en', type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL },
        date: new Date('2026-12-07T10:00:00.000Z'),
        id: 'cancel-1',
        isOwn: true,
        type: RESPONSE_TYPE.USER_MESSAGE,
      });
    });
    expect(line().textContent).toContain('Your draft is kept.');

    fireEvent.click(button('Resume'));

    expect(getStoreValue(inputTypeState)).toMatchObject({ type: INPUT_TYPE.CONTACT_SIMPLE });
    expect(getStoreValue(contactInputValueState)).toMatchObject({ body: 'Hello' });
    expect(line().textContent).toBe('');
  });

  it('gives the conversation back, and the focus to the question, with a countdown for each restart', () => {
    matchQueries(MEDIA.fine);
    renderWithStore(
      <>
        <Notices />
        <MessageForm />
      </>,
    );
    setStoreValue(userIdState, 'user-1');
    setStoreValue(undoableConversationState, { ...EMPTY_CONVERSATION, id: 'conversation-1' });
    expect(line().textContent).toContain('Conversation cleared.');
    const cells = () => [...line().querySelectorAll('i')];
    expect(cells()).toHaveLength(UNDO_DURATION / 1000);
    const [firstCell] = cells();

    setStoreValue(undoableConversationState, { ...EMPTY_CONVERSATION, id: 'conversation-2' });
    expect(cells()[0]).not.toBe(firstCell);

    button('Undo').focus();
    fireEvent.click(button('Undo'));

    expect(getStoreValue(conversationIdState)).toBe('conversation-2');
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Your question' }));
  });

  it('tries to open the conversation again when the visitor asks for it', () => {
    renderWithStore(<Notices />);
    setStoreValue(connectionPhaseState, 'failed');
    expect(line().textContent).toContain('The conversation could not be opened.');

    fireEvent.click(button('Try again'));

    expect(openConversation).toHaveBeenCalledOnce();
  });

  it.each([
    ['on a touch screen', [], false],
    ['in a conversation that is only read', [MEDIA.fine], true],
  ])(
    'gives the focus to the conversation that it opens again, still without a message, %s',
    (_case, queries, isReadOnly) => {
      matchQueries(...queries);
      vi.mocked(openConversation).mockImplementationOnce((store) => {
        store.set(connectionPhaseState, 'starting');
        return Promise.resolve();
      });
      const { container } = renderWithStore(<ConversationAndNotices />);
      setStoreValue(incognitoState, isReadOnly);
      setStoreValue(connectionPhaseState, 'failed');
      button('Try again').focus();

      fireEvent.click(button('Try again'));

      expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
      expect(document.activeElement).toBe(container.querySelector('#message-list'));
    },
  );
});
