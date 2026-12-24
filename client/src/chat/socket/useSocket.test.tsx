import { act, renderHook } from '@testing-library/react';
import { Provider } from 'jotai';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeSocket } from '../../../test/helpers/fakeSocket.ts';
import {
  beReady,
  greet,
  openGreetedConversation,
  serveConversation,
  textPayload,
} from '../../../test/helpers/openedConversation.ts';
import { getStore, getStoreValue, resetStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { INPUT_TYPE, USER_MESSAGE_TYPE } from '../../constants/index.ts';
import i18n from '../../i18n/index.ts';
import { postStart } from '../../services/api.ts';
import { answerState } from '../../store/chat.ts';
import { connectionState } from '../../store/connection.ts';
import { contactDeliveryState } from '../../store/delivery.ts';
import { inputTypeState, showInputState } from '../../store/input.ts';
import { leaveConversation, openConversation } from './conversation.ts';
import { useSocket } from './useSocket.ts';

vi.mock('../../services/api.ts');

const renderSocket = () =>
  renderHook(() => useSocket(), {
    wrapper: ({ children }) => <Provider store={getStore()}>{children}</Provider>,
  });

beforeEach(() => {
  resetStore();
});

afterEach(leaveConversation);

describe('useSocket', () => {
  it('sends what each control asks, in the language of the page', async () => {
    await openGreetedConversation(getStore());
    const { result } = renderSocket();
    const contact = { body: 'Hello', email: 'visitor@example.test', name: 'Visitor' };

    act(() => {
      result.current.sendDefaultMessage({ payload: 'skills', text: 'Skills' });
      result.current.sendContactMessage(contact);
    });
    await act(() => i18n.changeLanguage('fr'));
    act(() => {
      result.current.sendCancelContactMessage();
    });

    expect(fakeSocket.emittedPayloads('send_userMessage')).toStrictEqual([
      { content: { payload: 'skills', text: 'Skills' }, language: 'en', type: USER_MESSAGE_TYPE.DEFAULT },
      { content: contact, language: 'en', type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND },
      { content: {}, language: 'fr', type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL },
    ]);
  });

  it('closes the contact form with a confirmation that comes late, after a second try', async () => {
    await openGreetedConversation(getStore());
    const { result } = renderSocket();
    const contact = { body: 'Hello', email: 'visitor@example.test', name: 'Visitor' };
    const delivery = () => getStoreValue(contactDeliveryState);
    setStoreValue(showInputState, { data: {}, type: INPUT_TYPE.CONTACT_SIMPLE });
    act(() => {
      result.current.sendContactMessage(contact);
    });
    expect(delivery()).toBe('sending');
    setStoreValue(answerState, 'missing');
    expect(delivery()).toBe('unconfirmed');

    act(() => {
      result.current.sendContactMessage(contact);
    });
    expect(delivery()).toBe('sending');
    await act(() =>
      fakeSocket.receive('send_responses', {
        ...textPayload('confirmation', 'Your message is on its way.'),
        input: { data: {}, type: INPUT_TYPE.DEFAULT },
      }),
    );

    expect(delivery()).toBe('idle');
    expect(getStoreValue(inputTypeState)).toMatchObject({ type: INPUT_TYPE.DEFAULT });
  });

  it('opens the conversation on the second try, after a failure', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(postStart).mockRejectedValue(new Error('/api/start answered 500'));
    const { result } = renderSocket();
    await act(() => openConversation(getStore()));
    expect(getStoreValue(connectionState)).toBe('failed');

    serveConversation('conversation-1');
    await act(async () => {
      result.current.retryStart();
      await Promise.resolve();
    });
    await beReady();
    await greet();

    expect(getStoreValue(connectionState)).toBe('open');
  });
});
