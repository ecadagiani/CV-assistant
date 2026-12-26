/** What the visitor gets when their message cannot be read or understood. The LLM fails in chatLlmErrors.test.ts. */
import { describe, expect, it } from 'vitest';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { RESPONSE_TYPE } from '../../src/constants.ts';
import { contentOf } from './helpers/chatEvents.ts';
import { useChatServer } from './helpers/chatServer.ts';
import { useTestDatabase } from './helpers/database.ts';
import { detectDialogflowIntent } from './helpers/fakeDialogflow.ts';
import { ask, connectVisitor, sendMessage } from './helpers/visitor.ts';

useTestDatabase();
useChatServer();

describe('a message that fails', () => {
  it.each([
    ['is a string', 'hello'],
    ['has no type', { content: { text: 'hello' } }],
    ['has an unknown type', { content: { text: 'hello' }, type: 'NOT_A_MESSAGE_TYPE' }],
  ])('should be answered with an error, which is stored, when it %s', async (_problem, message) => {
    const visitor = await connectVisitor();

    const { answer, saved } = await sendMessage(visitor, message);

    expect(answer.responses.map(({ type }) => type)).toStrictEqual([RESPONSE_TYPE.TEXT_RESPONSE]);
    expect(contentOf(answer.responses[0])).toBe('An error occurred.');
    expect(saved.responseId).toBe(RESPONSE_ID.R_ERROR);
  });

  it('should be answered with an error, which is stored, when Dialogflow fails', async () => {
    const visitor = await connectVisitor();
    detectDialogflowIntent.mockRejectedValueOnce(new Error('DEADLINE_EXCEEDED'));

    const { answer, saved } = await ask(visitor, 'Is Dialogflow up?');

    expect(answer.responses.map(contentOf)).toStrictEqual(['An error occurred.']);
    expect(saved.error).toMatchObject({ message: 'DEADLINE_EXCEEDED' });
    expect(saved.responseId).toBe(RESPONSE_ID.R_ERROR);
  });

  it('should store what the admin shows of the error, and nothing else', async () => {
    const visitor = await connectVisitor();
    detectDialogflowIntent.mockRejectedValueOnce(Object.assign(new Error('UNAVAILABLE'), { code: 14, metadata: {} }));

    const { saved } = await ask(visitor, 'Is Dialogflow back?');

    expect(Object.keys(saved.error ?? {}).sort()).toStrictEqual(['message', 'name', 'stack']);
  });
});
