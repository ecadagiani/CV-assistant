/**
 * One conversation from end to end: the greeting, then an answer of each kind. The other chat*.test.ts play one part of
 * the chat each.
 *
 * Real: the socket server, the whole chat, MongoDB in memory, and the texts of `resources.fixtures`. Faked (see
 * setup.ts): Dialogflow, Google Translate, the LLM, Redis and the emails.
 */
import { describe, expect, it } from 'vitest';

import { PAYLOADS } from '#resources/constants/payloads.ts';
import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { RESPONSE_TYPE } from '../../src/constants.ts';
import { contentOf } from './helpers/chatEvents.ts';
import { useChatServer } from './helpers/chatServer.ts';
import { useTestDatabase } from './helpers/database.ts';
import { lastLlmRequest, scriptLlm } from './helpers/fakeChatProvider.ts';
import { scriptIntent } from './helpers/fakeDialogflow.ts';
import { changeSetting } from './helpers/settings.ts';
import { ask, click, connectVisitor, openPage } from './helpers/visitor.ts';

useTestDatabase();
useChatServer();

describe('a conversation', () => {
  it('should greet the visitor, then answer a click, a known question and an unknown one', async () => {
    const visitor = await connectVisitor();

    // 1. the visitor opens the page
    const { answer: greeting } = await openPage(visitor);

    expect(greeting.responses.map(({ type }) => type)).toStrictEqual([
      RESPONSE_TYPE.TEXT_RESPONSE,
      RESPONSE_TYPE.TEXT_RESPONSE,
    ]);
    expect(contentOf(greeting.responses[0])).toStrictEqual({
      en: 'Hello, I am the assistant of Robin Example, a fictional developer used for tests.',
      fr: "Bonjour, je suis l'assistant de Robin Example, un développeur fictif utilisé pour les tests.",
    });
    expect(greeting.buttons?.map(({ payload }) => payload)).toStrictEqual([
      PAYLOADS.SUMMARY,
      PAYLOADS.PDF_CV,
      PAYLOADS.ALL_POSSIBILITIES,
    ]);
    expect(greeting.buttons?.[0]?.text).toStrictEqual({ en: 'Summary', fr: 'Résumé' });

    // 2. they click on a button, which is not proposed again
    const { answer: summary } = await click(visitor, { payload: PAYLOADS.SUMMARY, text: 'Summary' });

    expect(contentOf(summary.responses[0])).toBe('Robin Example builds fictional software.');
    expect(summary.buttons).toHaveLength(3);
    expect(summary.buttons?.map(({ payload }) => payload)).not.toContain(PAYLOADS.SUMMARY);

    // 3. they type a question that Dialogflow recognizes: its answer is prepared
    scriptIntent('question.hobbies');
    const { answer: hobbies } = await ask(visitor, 'What are your hobbies?');

    expect(contentOf(hobbies.responses[0])).toBe('Robin enjoys fictional hiking.');

    // 4. they type another one: the LLM writes the answer, which fills an empty response as it comes
    await changeSetting('LLM_PROMPT', 'You are the assistant of Robin Example.');
    scriptLlm({ texts: ['Robin ', 'works ', 'remotely.'], tokens: 42 });
    const { answer, saved, start, stream } = await ask(visitor, 'Where does Robin work from these days?');

    expect(lastLlmRequest().system).toBe('You are the assistant of Robin Example.');

    const emptyResponse = start?.responses[0];
    expect(start).toMatchObject({ buttons: [], keepWaiting: true });
    expect(start?.responses).toHaveLength(1);
    expect(emptyResponse?.type).toBe(RESPONSE_TYPE.LLM_RESPONSE);
    expect(contentOf(emptyResponse)).toStrictEqual({ isVerified: false, text: '' });

    // Characterization: 'Robin ' is never sent alone, because waitForFirstText uses up the first piece of the stream. The
    // visitor misses nothing: each piece comes with the text before it. The last one only adds the token count
    expect(stream.map(({ content }) => content)).toStrictEqual([
      'Robin works ',
      'Robin works remotely.',
      'Robin works remotely.',
    ]);
    expect(stream.every(({ messageId }) => messageId === emptyResponse?.id)).toBe(true);

    // the complete answer takes the place of the streamed one, and brings the buttons
    expect(answer).not.toHaveProperty('keepWaiting');
    expect(answer.responses).toMatchObject([
      { content: { isVerified: false, text: 'Robin works remotely.' }, id: emptyResponse?.id },
    ]);
    expect(answer.buttons).toHaveLength(3);
    expect(answer.buttons?.slice(0, 2).map(({ payload }) => payload)).toStrictEqual([
      PAYLOADS.CONTACT_SIMPLE,
      PAYLOADS.ALL_POSSIBILITIES,
    ]);

    expect(saved.responseId).toBe(RESPONSE_ID.R_LLM);
    expect(saved.responses[0]?.content).toStrictEqual({ isVerified: false, text: 'Robin works remotely.' });
    expect(saved.tokens).toStrictEqual({ completion: 42, embedding: 7 }); // the fake embeddings cost a token a word
  });
});
