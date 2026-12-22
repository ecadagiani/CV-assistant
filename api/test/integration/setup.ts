import { vi } from 'vitest';

/**
 * Fakes every external service for the integration tests: no network, no secret, no Docker.
 * Real: MongoDB (in memory, see test/helpers/database.ts), the socket server, the middlewares, i18n.
 *
 * The fakes are vi.fn: a test scripts them with vi.mocked(...), and mockReset (vitest.config.ts)
 * restores the default behavior below after each test.
 */
import type * as RedisModule from '../../src/infra/redis/index.ts';

// Dialogflow and Google Translate: each test scripts DFdetectIntent
vi.mock(import('../../src/controllers/nluController/index.ts'), async (importOriginal) => ({
  ...(await importOriginal()),
  detectLanguageGT: vi.fn(() => Promise.resolve(null)),
  DFdetectIntent: vi.fn(),
}));

// Embedding API and Redis Stack: a deterministic in-memory vector store
vi.mock(import('../../src/controllers/llmController/embedding/index.ts'), async (importOriginal) => {
  const { fakeGetEmbedding } = await import('../helpers/fakeVectorStore.ts');
  return { ...(await importOriginal()), getEmbedding: vi.fn(fakeGetEmbedding) };
});
// the string form: the fake client holds only the commands the code calls
vi.mock('../../src/infra/redis/index.ts', async (importOriginal) => {
  const { fakeDeleteVectorDocuments, fakeListVectorDocumentIds, fakeQuerySimilarVectorByKNN, fakeRedisClient } =
    await import('../helpers/fakeVectorStore.ts');
  const original = await importOriginal<typeof RedisModule>();
  return {
    ...original,
    default: vi.fn(() => Promise.resolve(fakeRedisClient)),
    // the functions of the module call its real client, not the mocked default export
    deleteVectorDocuments: vi.fn(fakeDeleteVectorDocuments),
    ensureVectorIndexes: vi.fn(() => Promise.resolve({ created: false })),
    initRedis: vi.fn(() => Promise.resolve({ created: false })),
    listVectorDocumentIds: vi.fn(fakeListVectorDocumentIds),
    querySimilarVectorByKNN: vi.fn(fakeQuerySimilarVectorByKNN),
  };
});

// LLM: each test scripts what the provider streams
vi.mock(import('../../src/controllers/llmController/providers/index.ts'), async (importOriginal) => {
  const { streamChat } = await import('../helpers/fakeChatProvider.ts');
  return { ...(await importOriginal()), getChatProvider: vi.fn(() => ({ streamChat })) };
});

// Emails: nothing is sent, and the address check makes no DNS query
vi.mock(import('../../src/controllers/emailController/index.ts'), () => ({
  createTransporter: vi.fn(),
  sendContactSimpleMail: vi.fn(() => Promise.resolve()),
  sendEmail: vi.fn(() => Promise.resolve()),
  testMail: vi.fn(),
}));
vi.mock('node:dns/promises', async (importOriginal) => {
  const resolveMx = vi.fn(() => Promise.resolve([{ exchange: 'mail.example.com', priority: 10 }]));
  // the Resolver that checkUserMessage builds looks up through `resolveMx`, which a test changes for one call
  return {
    ...(await importOriginal<object>()),
    resolveMx,
    Resolver: class {
      resolveMx = resolveMx;
    },
  };
});

// IP geolocation brokers (ipapi, ipinfo...): an unknown location
vi.mock(import('../../src/controllers/ipController/index.ts'), async (importOriginal) => ({
  ...(await importOriginal()),
  getIpData: vi.fn(() => Promise.resolve({ city: null, country: null, region: null })),
}));
