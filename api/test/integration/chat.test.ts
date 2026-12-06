/**
 * Reference conversation played over a real Socket.IO connection.
 *
 * Real: the socket server, the whole middleware chain, MongoDB (in memory), i18n and the
 * public fixtures of `resources.fixtures`.
 * Faked: Dialogflow and Google Translate, the embedding API, the Redis vector store,
 * the LLM stream, and the email sending.
 */
import type { AddressInfo } from 'node:net';

import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { createServer, type Server as HttpServer } from 'node:http';
import { type Socket as ClientSocket, io as connectClient } from 'socket.io-client';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { PAYLOADS } from '#resources/constants/payloads.js';
import { RESPONSE_ID } from '#resources/constants/responseId.js';

import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../../src/constants.js';
import { streamLlmResponse } from '../../src/controllers/llmController/openai.js';
import { DFdetectIntent } from '../../src/controllers/nluController.js';
import { getAllSettings } from '../../src/controllers/settingController.js';
import connectToMongo from '../../src/db.js';
import initI18n from '../../src/i18n.js';
import Conversation from '../../src/models/conversation.js';
import Message from '../../src/models/message.js';
import User from '../../src/models/user.js';
import rateLimiters from '../../src/rateLimiters.js';
import createSocket from '../../src/socket.js';

vi.mock(import('../../src/controllers/nluController.js'), async (importOriginal) => ({
  ...(await importOriginal()),
  detectLanguageGT: vi.fn(() => Promise.resolve(null)),
  DFdetectIntent: vi.fn(),
}));

vi.mock(import('../../src/controllers/llmController/embedding.js'), () => ({
  getEmbedding: vi.fn(() => Promise.resolve({ embedding: [0.1, 0.2, 0.3], totalTokens: 3 })),
}));

vi.mock(import('../../src/controllers/llmController/openai.js'), async (importOriginal) => ({
  ...(await importOriginal()),
  streamLlmResponse: vi.fn(),
}));

vi.mock(import('../../src/redisClient.js'), async (importOriginal) => {
  const fakeRedisClient = {
    del: () => Promise.resolve(1),
    json: {
      get: () => Promise.resolve(null),
      set: () => Promise.resolve('OK'),
    },
  };
  return {
    ...(await importOriginal()),
    default: vi.fn(() => Promise.resolve(fakeRedisClient)),
    initRedis: vi.fn(() => Promise.resolve()),
    querySimilarVectorByKNN: vi.fn(() => Promise.resolve([])),
  };
});

vi.mock(import('../../src/controllers/emailController.js'), () => ({
  createTransporter: vi.fn(),
  sendContactSimpleMail: vi.fn(() => Promise.resolve()),
  sendEmail: vi.fn(() => Promise.resolve()),
  testMail: vi.fn(),
}));

interface FrontResponse {
  content: unknown;
  id: string;
  type: string;
}

interface FrontButton {
  payload: string;
  text: { en: string; fr: string };
}

interface ServerResponses {
  buttons: FrontButton[];
  input: { type: string };
  language: string;
  responses: FrontResponse[];
}

interface StreamEvent {
  content: string;
  isDone: boolean;
  messageId: string;
}

interface LlmChunk {
  isDone: boolean;
  isStreamDone: boolean;
  response: string;
  totalTokens?: number;
}

const EVENT_TIMEOUT_MS = 5000;

let mongoServer: MongoMemoryServer;
let httpServer: HttpServer;
let serverUrl: string;
const openSockets: ClientSocket[] = [];

function nextEvent<T>(socket: ClientSocket, event: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`No '${event}' event within ${String(EVENT_TIMEOUT_MS)} ms`));
    }, EVENT_TIMEOUT_MS);
    socket.once(event, (payload: T) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

function collectStream(socket: ClientSocket): Promise<StreamEvent[]> {
  return new Promise((resolve, reject) => {
    const events: StreamEvent[] = [];
    const timer = setTimeout(() => {
      reject(new Error('The LLM stream did not finish'));
    }, EVENT_TIMEOUT_MS);
    const onStream = (event: StreamEvent): void => {
      events.push(event);
      if (event.isDone) {
        clearTimeout(timer);
        socket.off('send_stream', onStream);
        resolve(events);
      }
    };
    socket.on('send_stream', onStream);
  });
}

/** Creates a visitor and a conversation, as the POST /api/start route does. */
async function createVisitor(): Promise<{ conversationId: string; userId: string }> {
  const user = await User.create({});
  const conversation = await Conversation.create({
    ip: { address: '127.0.0.1' },
    language: 'en',
    user: user._id,
  });
  user.conversations.push(conversation._id);
  await user.save();
  return { conversationId: conversation._id.toString(), userId: user._id.toString() };
}

async function connectVisitor(): Promise<{ conversationId: string; socket: ClientSocket; userId: string }> {
  const { conversationId, userId } = await createVisitor();
  const socket = connectClient(serverUrl, {
    auth: { conversationId, userId },
    reconnection: false,
    transports: ['websocket'],
  });
  openSockets.push(socket);
  await nextEvent(socket, 'ready');
  return { conversationId, socket, userId };
}

/**
 * The server sends its responses, then frees the one-reply-at-a-time lock of the user: a message
 * sent in between is dropped without an answer. A visitor never types that fast, a test does.
 */
async function waitForReplyLock(userId: string): Promise<void> {
  const { oneReplyAtTimePerUser } = rateLimiters;
  if (!oneReplyAtTimePerUser) throw new Error('The oneReplyAtTimePerUser rate limiter does not exist');
  await vi.waitFor(async () => {
    const limit = await oneReplyAtTimePerUser.rateLimiter.get(userId);
    expect(limit?.consumedPoints ?? 0).toBeLessThanOrEqual(0);
  });
}

function contentOf(response: FrontResponse | undefined): unknown {
  return response?.content;
}

function scriptLlmStream(chunks: string[], totalTokens: number): void {
  vi.mocked(streamLlmResponse).mockImplementation(async function* fakeStream(): AsyncGenerator<LlmChunk> {
    let response = '';
    for (const [index, chunk] of chunks.entries()) {
      response += chunk;
      await Promise.resolve();
      yield { isDone: false, isStreamDone: index === chunks.length - 1, response };
    }
    yield {
      isDone: true,
      isStreamDone: true,
      response,
      totalTokens,
    };
  });
}

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await initI18n();
  await connectToMongo(mongoServer.getUri());

  httpServer = createServer();
  createSocket(httpServer);
  await new Promise<void>((resolve) => {
    httpServer.listen(0, resolve);
  });
  const { port } = httpServer.address() as AddressInfo;
  serverUrl = `http://localhost:${String(port)}`;
});

afterEach(() => {
  for (const socket of openSockets.splice(0)) socket.disconnect();
  vi.mocked(DFdetectIntent).mockReset();
  vi.mocked(streamLlmResponse).mockReset();
});

afterAll(async () => {
  await new Promise<void>((resolve) => {
    httpServer.close(() => {
      resolve();
    });
  });
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe('chat over the socket', () => {
  it('plays the reference conversation: welcome, button, intent, LLM answer in streaming', async () => {
    const { conversationId, socket, userId } = await connectVisitor();

    // 1. Welcome message of a new visitor
    const welcomePromise = nextEvent<ServerResponses>(socket, 'send_responses');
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
    expect(welcome.buttons.map((b) => b.payload)).toStrictEqual([
      PAYLOADS.SUMMARY,
      PAYLOADS.PDF_CV,
      PAYLOADS.ALL_POSSIBILITIES,
    ]);
    expect(welcome.buttons[0]?.text).toStrictEqual({ en: 'Summary', fr: 'Résumé' });

    // 2. Click on the "Summary" button
    const summaryPromise = nextEvent<ServerResponses>(socket, 'send_responses');
    socket.emit('send_userMessage', {
      content: { payload: PAYLOADS.SUMMARY, text: 'Summary' },
      type: USER_MESSAGE_TYPE.DEFAULT,
    });
    const summary = await summaryPromise;

    expect(contentOf(summary.responses[0])).toBe('Robin Example builds fictional software.');
    expect(summary.buttons).toHaveLength(3);
    expect(summary.buttons.map((b) => b.payload)).not.toContain(PAYLOADS.SUMMARY);

    // 3. Free text recognized by Dialogflow
    vi.mocked(DFdetectIntent).mockResolvedValueOnce({
      intent: { displayName: 'question.hobbies', isFallback: false },
      parameters: null,
    });
    await waitForReplyLock(userId);
    const hobbiesPromise = nextEvent<ServerResponses>(socket, 'send_responses');
    socket.emit('send_userMessage', {
      content: { text: 'What are your hobbies?' },
      type: USER_MESSAGE_TYPE.DEFAULT,
    });
    const hobbies = await hobbiesPromise;

    expect(contentOf(hobbies.responses[0])).toBe('Robin enjoys fictional hiking.');

    // 4. Free text not recognized: the LLM answers in streaming
    vi.mocked(DFdetectIntent).mockResolvedValueOnce({
      intent: { displayName: 'Default Fallback Intent', isFallback: true },
      parameters: null,
    });
    await waitForReplyLock(userId);
    scriptLlmStream(['Robin ', 'works ', 'remotely.'], 42);
    const llmPromise = nextEvent<ServerResponses>(socket, 'send_responses');
    const streamPromise = collectStream(socket);
    socket.emit('send_userMessage', {
      content: { text: 'Where does Robin work from these days?' },
      type: USER_MESSAGE_TYPE.DEFAULT,
    });

    const llmAnswer = await llmPromise;
    const llmResponse = llmAnswer.responses[0];
    expect(llmAnswer.responses).toHaveLength(1);
    expect(llmResponse?.type).toBe(RESPONSE_TYPE.LLM_RESPONSE);
    expect(llmResponse?.content).toStrictEqual({ isVerified: false, text: '' });
    expect(llmAnswer.buttons.map((b) => b.payload).slice(0, 2)).toStrictEqual([
      PAYLOADS.CONTACT_SIMPLE,
      PAYLOADS.ALL_POSSIBILITIES,
    ]);

    const stream = await streamPromise;
    // Characterization: the llmResponse middleware probes the first chunk under a timeout, so
    // that chunk is never sent. Each chunk carries the whole text so far, so the client still
    // ends with the full answer. If the probe changes, update this expectation.
    expect(stream.map((e) => e.content)).toStrictEqual(['Robin works ', 'Robin works remotely.']);
    expect(stream.every((e) => e.messageId === llmResponse?.id)).toBe(true);

    const prompt = vi.mocked(streamLlmResponse).mock.calls[0]?.[0];
    expect(prompt).toContain('You are a professional AI assistant');

    // the final answer is saved once the stream is done
    await vi.waitFor(async () => {
      const saved = await Message.findOne({ conversation: conversationId, responseId: RESPONSE_ID.R_LLM }).lean();
      expect(saved?.responses[0]?.content).toStrictEqual({ isVerified: false, text: 'Robin works remotely.' });
      expect(saved?.tokens).toStrictEqual({ completion: 42, embedding: 3 });
    });
  });

  it('answers with the error response when the message payload is invalid', async () => {
    const { socket } = await connectVisitor();

    const errorPromise = nextEvent<ServerResponses>(socket, 'send_responses');
    socket.emit('send_userMessage', { content: { text: 'hello' }, type: 'NOT_A_MESSAGE_TYPE' });
    const answer = await errorPromise;

    expect(answer.responses.map((r) => r.type)).toStrictEqual([RESPONSE_TYPE.TEXT_RESPONSE]);
    expect(contentOf(answer.responses[0])).toBe('An error occurred.');
  });

  it('answers with the timeout response when the LLM sends nothing in time', async () => {
    const { conversationId, socket, userId } = await connectVisitor();
    vi.mocked(DFdetectIntent).mockResolvedValueOnce({
      intent: { displayName: 'Default Fallback Intent', isFallback: true },
      parameters: null,
    });
    vi.mocked(streamLlmResponse).mockImplementation(async function* silentStream(): AsyncGenerator<LlmChunk> {
      await new Promise<never>(() => undefined);
      yield { isDone: true, isStreamDone: true, response: '' };
    });

    // getAllSettings() returns the live settings cache that getSetting reads, so this override reaches
    // the LLM middleware. If it ever returns a copy, or LLM_TIMEOUT is renamed, this test waits 10 s and times out.
    const settings = (await getAllSettings()) as { LLM_TIMEOUT?: unknown };
    const defaultTimeout = settings.LLM_TIMEOUT;
    settings.LLM_TIMEOUT = 100;
    try {
      const answerPromise = nextEvent<ServerResponses>(socket, 'send_responses');
      socket.emit('send_userMessage', {
        content: { text: 'Where does Robin work from these days?' },
        type: USER_MESSAGE_TYPE.DEFAULT,
      });
      const answer = await answerPromise;

      expect(answer.responses.map((r) => r.type)).toStrictEqual([RESPONSE_TYPE.TEXT_RESPONSE]);
      expect(contentOf(answer.responses[0])).toBe('Sorry, I took too long to answer.');
      await waitForReplyLock(userId);
      const saved = await Message.findOne({ conversation: conversationId, responseId: RESPONSE_ID.R_LLM_TIMEOUT });
      expect(saved).not.toBeNull();
    } finally {
      settings.LLM_TIMEOUT = defaultTimeout;
    }
  });
});
