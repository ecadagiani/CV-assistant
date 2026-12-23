/** What the page tells the head of an answer, while the server plays it. */
import { act } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { fakeSocket } from '../../../test/helpers/fakeSocket.ts';
import { HeadPage } from '../../../test/helpers/headPage.tsx';
import { ask, llmMessage, openGreetedConversation, textMessage } from '../../../test/helpers/openedConversation.ts';
import { resize, stubResizeObserver } from '../../../test/helpers/resizeObserver.ts';
import { getStore, renderWithStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { lastInput } from '../../../test/helpers/watchedHead.ts';
import { leaveConversation, restartConversation } from '../../chat/socket/conversation.ts';
import { answerState } from '../../store/chat.ts';

vi.mock('../../services/api.ts');
vi.mock('../../head/index.ts', async () => (await import('../../../test/helpers/watchedHead.ts')).watchedHead);

const receive = (event: string, payload: unknown) => act(() => fakeSocket.receive(event, payload));
const stream = (content: string, isDone: boolean) => receive('send_stream', { content, isDone, messageId: 'streamed' });

/** The server asks the visitor to wait, before an answer that takes time. */
const askToWait = () =>
  receive('send_responses', { keepWaiting: true, responses: [textMessage('wait', 'One moment.')] });

beforeEach(async () => {
  stubResizeObserver();
  renderWithStore(<HeadPage />);
  resize({ height: 200, width: 100 });
  await openGreetedConversation(getStore());
  await act(() => vi.dynamicImportSettled());
  ask('What does Alex build?');
});

afterEach(leaveConversation);

it('thinks until the answer is whole, then says its last text', async () => {
  expect(lastInput()).toMatchObject({ activity: 'thinking', speech: null });
  await askToWait();
  expect(lastInput()).toMatchObject({ activity: 'thinking', speech: null });

  await receive('send_responses', { responses: [textMessage('robots', 'Robots.'), textMessage('maps', 'And maps.')] });

  expect(lastInput()).toMatchObject({ activity: 'idle', speech: { id: 'maps', text: 'And maps.' } });
});

it('says a text while the server writes it, and thinks again while the page waits for what follows', async () => {
  await askToWait();
  await receive('send_responses', { keepWaiting: true, responses: [llmMessage('streamed', '')] });
  expect(lastInput()).toMatchObject({ activity: 'thinking', speech: null });

  await stream('Alex builds', false);
  expect(lastInput()).toMatchObject({ activity: 'idle', speech: { id: 'streamed', text: 'Alex builds' } });

  await stream('Alex builds robots.', true);
  expect(lastInput()).toMatchObject({ activity: 'thinking', speech: { id: 'streamed', text: 'Alex builds robots.' } });

  await receive('send_responses', {
    completesResponseId: 'streamed',
    responses: [llmMessage('streamed', 'Alex builds robots.'), textMessage('maps', 'And maps.')],
  });
  expect(lastInput()).toMatchObject({ activity: 'idle', speech: { id: 'maps' } });
});

it('says nothing for an answer that does not come', async () => {
  await askToWait();
  setStoreValue(answerState, 'missing');

  expect(lastInput()).toMatchObject({ activity: 'idle', speech: null });
});

it('does not think while a restart opens another conversation', () => {
  act(() => {
    restartConversation(getStore());
  });

  expect(lastInput()).toMatchObject({ activity: 'idle', speech: null });
});
