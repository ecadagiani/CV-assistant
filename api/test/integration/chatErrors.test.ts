/** What the visitor gets when their message cannot be read or understood. The LLM fails in chatLlmErrors.test.ts. */
import { describe, expect, it, vi } from 'vitest';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { RESPONSE_TYPE } from '../../src/constants.ts';
import { detectLanguageLocally, detectLanguageWithGoogle } from '../../src/controllers/nluController.ts';
import { ConversationModel } from '../../src/models/conversation.ts';
import { contentOf } from './helpers/chatEvents.ts';
import { useChatServer } from './helpers/chatServer.ts';
import { useTestDatabase } from './helpers/database.ts';
import { ANY_ANSWER, scriptLlm } from './helpers/fakeChatProvider.ts';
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
});

describe('a question typed while Dialogflow fails', () => {
  it('should be answered by the LLM, without an error nor an intent', async () => {
    const visitor = await connectVisitor();
    detectDialogflowIntent.mockRejectedValueOnce(new Error('DEADLINE_EXCEEDED'));
    scriptLlm({ texts: ['Robin ', 'sails.'] });

    const { answer, saved } = await ask(visitor, 'Is Dialogflow up?');

    expect(answer.responses.map(contentOf)).toStrictEqual([{ isVerified: false, text: 'Robin sails.' }]);
    expect(saved.responseId).toBe(RESPONSE_ID.R_LLM);
    expect(saved).not.toHaveProperty('error');
    expect(saved).not.toHaveProperty('intent');
  });

  it('should be answered in French when it is in French, on a page in English', async () => {
    const visitor = await connectVisitor({ language: 'en' });
    detectDialogflowIntent.mockRejectedValueOnce(new Error('DEADLINE_EXCEEDED'));
    scriptLlm(ANY_ANSWER);

    const { saved } = await ask(visitor, 'Quels sont les loisirs de Robin pendant le weekend ?');

    expect(saved).toMatchObject({ language: 'fr', responseId: RESPONSE_ID.R_LLM });
  });

  it('should be answered in the language of the page when Google Translate fails too, on a wrong local guess', async () => {
    const visitor = await connectVisitor({ language: 'fr' });
    const question = 'Tu connais React et Node ?';
    detectDialogflowIntent.mockRejectedValueOnce(new Error('UNAUTHENTICATED'));
    vi.mocked(detectLanguageWithGoogle).mockRejectedValueOnce(new Error('UNAUTHENTICATED'));
    scriptLlm(ANY_ANSWER);

    const { saved } = await ask(visitor, question);

    expect(detectLanguageLocally(question)).toBe('la'); // Latin: without a wrong guess, this test checks nothing
    expect(saved).toMatchObject({ detectedLanguage: null, language: 'fr', responseId: RESPONSE_ID.R_LLM });
    expect(await ConversationModel.findById(visitor.conversationId).lean()).toMatchObject({ language: 'fr' });
  });
});
