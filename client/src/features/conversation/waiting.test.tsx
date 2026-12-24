/** The cells that wait under the last question, while the server plays an answer that the LLM writes. */
import { act, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { leaveConversation } from 'src/chat/connection/conversation';
import { answerState } from 'src/store/answer';

import { fakeSocket } from '../../../test/helpers/fakeSocket';
import { ask, llmMessage, openGreetedConversation, textMessage } from '../../../test/helpers/openedConversation';
import { getStore, renderWithStore, setStoreValue } from '../../../test/helpers/store';
import Conversation from './Conversation';

vi.mock('src/services/api');

let container: HTMLElement;

const cellCount = () => container.querySelectorAll('[aria-hidden="true"] > i').length;
const receive = (event: string, payload: unknown) => act(() => fakeSocket.receive(event, payload));
const receiveText = (content: string, isDone: boolean) =>
  receive('send_stream', { content, isDone, messageId: 'answer' });

beforeEach(async () => {
  ({ container } = renderWithStore(<Conversation currentExchangeRef={null} ref={null} welcomeSlotRef={null} />));
  await openGreetedConversation(getStore());
});

afterEach(leaveConversation);

it('stay until the answer has a text to show, then come back for what follows the text', async () => {
  expect(cellCount()).toBe(0);
  ask('What does Alex do?');
  expect(cellCount()).toBe(5);

  // the server announces the answer before its first word
  await receive('send_responses', { buttons: [], keepWaiting: true, responses: [llmMessage('answer', '')] });
  expect(cellCount()).toBe(5);
  await receiveText('\n', false);
  expect(cellCount()).toBe(5);

  await receiveText('Alex', false);
  expect(screen.getByText('Alex')).toBeDefined();
  expect(cellCount()).toBe(0);

  await receiveText('Alex builds robots.', true);
  expect(cellCount()).toBe(5);

  await receive('send_responses', {
    completesResponseId: 'answer',
    responses: [llmMessage('answer', 'Alex builds robots.'), textMessage('layout', 'And maps.')],
  });
  expect(screen.getByText('And maps.')).toBeDefined();
  expect(cellCount()).toBe(0);
});

it('give way to a sentence when no answer comes, and an answer that comes late to its text', async () => {
  ask('What does Alex do?');
  setStoreValue(answerState, 'missing');
  expect(cellCount()).toBe(0);
  const exchange = screen.getByRole('group', { name: 'You: What does Alex do?' });
  expect(exchange.lastElementChild?.textContent).toBe('No answer. You can ask again.');

  await receive('send_responses', { responses: [textMessage('late', 'Alex builds robots.')] });
  expect(exchange.lastElementChild?.textContent).toBe('Assistant: Alex builds robots.');
  expect(screen.queryByText('No answer. You can ask again.')).toBeNull();
});
