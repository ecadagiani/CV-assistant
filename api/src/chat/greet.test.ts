import { describe, expect, it, vi } from 'vitest';

import { fakeConversation, fakeMessage, fakeSocket } from '../../test/helpers/chatFakes.ts';
import { answerWithError } from './answerWithError.ts';
import { createMessage } from './createMessage.ts';
import { greetVisitor } from './greet.ts';
import { runChain } from './runChain.ts';

vi.mock('./answerWithError.ts', () => ({ answerWithError: vi.fn() }));
vi.mock('./chains.ts', () => ({ GREETING_CHAIN: ['the steps of a greeting'] }));
vi.mock('./createMessage.ts', () => ({ createMessage: vi.fn() }));
vi.mock('./runChain.ts', () => ({ runChain: vi.fn() }));

describe('greetVisitor', () => {
  it('should run the steps of a greeting on a message in the language of the page', async () => {
    const conversation = fakeConversation();
    const message = fakeMessage();
    const socket = fakeSocket();
    vi.mocked(createMessage).mockResolvedValue(message);

    await greetVisitor({ conversation, socket }, 'fr');

    expect(createMessage).toHaveBeenCalledExactlyOnceWith(conversation, { language: 'fr', type: 'INITIATE' });
    expect(runChain).toHaveBeenCalledExactlyOnceWith(['the steps of a greeting'], { conversation, message, socket });
  });

  it('should answer with an error, stored in the message, when a step fails', async () => {
    const conversation = fakeConversation();
    const message = fakeMessage();
    const socket = fakeSocket();
    vi.mocked(createMessage).mockResolvedValue(message);
    vi.mocked(runChain).mockRejectedValue(new Error('Mongo down'));

    await greetVisitor({ conversation, socket }, 'fr');

    expect(answerWithError).toHaveBeenCalledExactlyOnceWith(new Error('Mongo down'), {
      conversation,
      message,
      socket,
    });
  });
});
