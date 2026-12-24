/**
 * Reference conversation played over a real Socket.IO connection.
 *
 * Real: the socket server, the whole middleware chain, MongoDB (in memory), i18n and the
 * public fixtures of `resources.fixtures`.
 * Faked (test/integration/setup.ts): Dialogflow and Google Translate, the embedding API, the Redis
 * vector store, the LLM stream, and the email sending.
 */
import { describe, expect, it, vi } from 'vitest';

import { PAYLOADS } from '#resources/constants/payloads.ts';
import { QUESTION_ID } from '#resources/constants/questionId.ts';
import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../../src/constants.ts';
import { getAllSettings } from '../../src/controllers/settingController/index.ts';
import { LlmLimiterModel } from '../../src/models/llmLimiter.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import {
  ask,
  collectStream,
  connectVisitor,
  contentOf,
  EVENT_TIMEOUT_MS,
  eventsAfter,
  nextEvent,
  scriptFallbackIntent,
  scriptIntent,
  useChatServer,
  waitForReplyLock,
} from './helpers/chatClient.ts';
import { useTestDatabase } from './helpers/database.ts';
import { lastLlmRequest, scriptLlmStream, streamChat } from './helpers/fakeChatProvider.ts';

useTestDatabase();
useChatServer();

describe('chat over the socket', () => {
  it('plays the reference conversation: welcome, button, intent, LLM answer in streaming', async () => {
    const visitor = await connectVisitor();
    const { conversationId, socket } = visitor;

    // 1. Welcome message of a new visitor
    const welcomePromise = nextEvent(socket);
    socket.emit('send_init', { conversationId });
    const welcome = await welcomePromise;

    expect(welcome.responses.map((r) => r.type)).toStrictEqual([
      RESPONSE_TYPE.TEXT_RESPONSE,
      RESPONSE_TYPE.TEXT_RESPONSE,
    ]);
    expect(contentOf(welcome.responses[0])).toStrictEqual({
      en: 'Hello, I am the assistant of Robin Example, a fictional developer used for tests.',
      fr: "Bonjour, je suis l'assistant de Robin Example, un développeur fictif utilisé pour les tests.",
    });
    expect(welcome.buttons?.map((b) => b.payload)).toStrictEqual([
      PAYLOADS.SUMMARY,
      PAYLOADS.PDF_CV,
      PAYLOADS.ALL_POSSIBILITIES,
    ]);
    expect(welcome.buttons?.[0]?.text).toStrictEqual({ en: 'Summary', fr: 'Résumé' });

    // 2. Click on the "Summary" button
    const summary = await ask(visitor, { payload: PAYLOADS.SUMMARY, text: 'Summary' });

    expect(contentOf(summary.responses[0])).toBe('Robin Example builds fictional software.');
    expect(summary.buttons).toHaveLength(3);
    expect(summary.buttons?.map((b) => b.payload)).not.toContain(PAYLOADS.SUMMARY);

    // 3. Free text recognized by Dialogflow
    scriptIntent('question.hobbies');
    const hobbies = await ask(visitor, { text: 'What are your hobbies?' });

    expect(contentOf(hobbies.responses[0])).toBe('Robin enjoys fictional hiking.');

    // 4. Free text not recognized: the LLM answers in streaming
    scriptFallbackIntent();
    scriptLlmStream(['Robin ', 'works ', 'remotely.'], 42);
    await waitForReplyLock(visitor.userId);
    const llmPromise = eventsAfter(visitor, 2);
    const streamPromise = collectStream(socket);
    socket.emit('send_userMessage', {
      content: { text: 'Where does Robin work from these days?' },
      type: USER_MESSAGE_TYPE.DEFAULT,
    });

    const [[llmStart, llmAnswer], stream] = await Promise.all([llmPromise, streamPromise]);
    const llmResponse = llmStart?.responses[0];
    expect(llmStart).toMatchObject({ buttons: [], keepWaiting: true });
    expect(llmStart?.responses).toHaveLength(1);
    expect(llmResponse?.type).toBe(RESPONSE_TYPE.LLM_RESPONSE);
    expect(contentOf(llmResponse)).toStrictEqual({ isVerified: false, text: '' });

    // Characterization: the answerWithLlm middleware probes the first chunk under a timeout, so
    // that chunk is never sent. Each chunk carries the whole text so far, so the client still
    // ends with the full answer. The last item, which carries the tokens, repeats it. If the probe changes, update
    // this expectation.
    expect(stream.map((e) => e.content)).toStrictEqual([
      'Robin works ',
      'Robin works remotely.',
      'Robin works remotely.',
    ]);
    expect(stream.every((e) => e.messageId === llmResponse?.id)).toBe(true);

    // the complete answer replaces the first one, with its buttons
    expect(llmAnswer).not.toHaveProperty('keepWaiting');
    expect(llmAnswer?.responses).toMatchObject([
      { content: { isVerified: false, text: 'Robin works remotely.' }, id: llmResponse?.id },
    ]);
    expect(llmAnswer?.buttons).toHaveLength(3);
    expect(llmAnswer?.buttons?.slice(0, 2).map((b) => b.payload)).toStrictEqual([
      PAYLOADS.CONTACT_SIMPLE,
      PAYLOADS.ALL_POSSIBILITIES,
    ]);

    expect(lastLlmRequest().system).toContain('You are a professional AI assistant');

    // saved after it is sent
    await vi.waitFor(
      async () => {
        const saved = await MessageModel.findOne({
          conversation: conversationId,
          responseId: RESPONSE_ID.R_LLM,
        }).lean();
        expect(saved?.responses[0]?.content).toStrictEqual({ isVerified: false, text: 'Robin works remotely.' });
        expect(saved?.tokens).toStrictEqual({ completion: 42, embedding: 7 });
      },
      { timeout: EVENT_TIMEOUT_MS },
    );
  });

  it('answers an intent the code does not know with the LLM, like a message with no matched intent', async () => {
    // the smalltalk intents are deleted from Dialogflow after the code that answered them
    const visitor = await connectVisitor();
    const question = 'Hello there, how are you doing?';
    scriptIntent('smalltalk.greetings.hello');
    scriptLlmStream(['Hello, ', 'I am fine.'], 5);

    const [answer, stream] = await Promise.all([ask(visitor, { text: question }), collectStream(visitor.socket)]);

    expect(answer.responses.map((r) => r.type)).toStrictEqual([RESPONSE_TYPE.LLM_RESPONSE]);
    expect(stream.at(-1)?.content).toBe('Hello, I am fine.');
    expect(streamChat).toHaveBeenCalledOnce();
    await vi.waitFor(
      async () => {
        const saved = await MessageModel.findOne({
          conversation: visitor.conversationId,
          'userMessage.content.text': question,
        }).lean();
        expect(saved).toMatchObject({ questionId: QUESTION_ID.Q_UNKNOWN, responseId: RESPONSE_ID.R_LLM });
        expect(saved?.responses[0]?.content).toStrictEqual({ isVerified: false, text: 'Hello, I am fine.' });
      },
      { timeout: EVENT_TIMEOUT_MS },
    );
  });

  it('answers with the error response when the message payload is invalid', async () => {
    const { socket } = await connectVisitor();

    const errorPromise = nextEvent(socket);
    socket.emit('send_userMessage', { content: { text: 'hello' }, type: 'NOT_A_MESSAGE_TYPE' });
    const answer = await errorPromise;

    expect(answer.responses.map((r) => r.type)).toStrictEqual([RESPONSE_TYPE.TEXT_RESPONSE]);
    expect(contentOf(answer.responses[0])).toBe('An error occurred.');
  });

  it('answers with the timeout response when the LLM sends nothing in time', async () => {
    const { conversationId, socket, userId } = await connectVisitor();
    scriptFallbackIntent();
    streamChat.mockImplementation(async function* silentStream() {
      await new Promise<never>(() => undefined);
      yield { text: 'Too late.', type: 'text' };
    });

    // getAllSettings() returns the live settings cache that getSetting reads, so this override reaches
    // the LLM middleware. If it ever returns a copy, or LLM_TIMEOUT is renamed, this test waits 10 s and times out.
    const settings = (await getAllSettings()) as { LLM_TIMEOUT?: unknown };
    const defaultTimeout = settings.LLM_TIMEOUT;
    settings.LLM_TIMEOUT = 100;
    try {
      const answerPromise = nextEvent(socket);
      socket.emit('send_userMessage', {
        content: { text: 'Where does Robin work from these days?' },
        type: USER_MESSAGE_TYPE.DEFAULT,
      });
      const answer = await answerPromise;

      expect(answer.responses.map((r) => r.type)).toStrictEqual([RESPONSE_TYPE.TEXT_RESPONSE]);
      expect(contentOf(answer.responses[0])).toBe('Sorry, I took too long to answer.');
      await waitForReplyLock(userId);
      const saved = await MessageModel.findOne({ conversation: conversationId, responseId: RESPONSE_ID.R_LLM_TIMEOUT });
      expect(saved).not.toBeNull();
      // a timeout consumes no LLM answer of the visitor
      const limiter = await LlmLimiterModel.findOne({ user: userId }).lean();
      expect(limiter).toMatchObject({ largeModelCount: 0, slimModelCount: 0 });
    } finally {
      settings.LLM_TIMEOUT = defaultTimeout;
    }
  });
});
