import { act, renderHook } from '@testing-library/react';
import { Provider } from 'jotai';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { INPUT_TYPE, USER_MESSAGE_TYPE } from 'src/constants';
import i18n from 'src/i18n';
import { postStart } from 'src/services/api';
import { answerState } from 'src/store/answer';
import { connectionState } from 'src/store/connection';
import { contactDeliveryState } from 'src/store/delivery';
import { currentInputState, showInputState } from 'src/store/input';

import { fakeSocket } from '../../../test/helpers/fakeSocket';
import {
  beReady,
  greet,
  openGreetedConversation,
  serveConversation,
  textPayload,
} from '../../../test/helpers/openedConversation';
import { getStore, getStoreValue, resetStore, setStoreValue } from '../../../test/helpers/store';
import { leaveConversation, openConversation } from './conversation';
import { useConversationActions } from './useConversationActions';

vi.mock('src/services/api');

const renderSocket = () =>
  renderHook(() => useConversationActions(), {
    wrapper: ({ children }) => <Provider store={getStore()}>{children}</Provider>,
  });

beforeEach(() => {
  resetStore();
});

afterEach(leaveConversation);

describe('useConversationActions', () => {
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
    expect(getStoreValue(currentInputState)).toMatchObject({ type: INPUT_TYPE.DEFAULT });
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
