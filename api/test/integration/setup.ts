/**
 * Replaces every outside service of the integration tests: no network, no secret, no Docker. MongoDB runs in memory
 * (helpers/database.ts), and the rest is the real code.
 *
 * A test can give a replacement another answer. The next test gets the one below again: see mockReset in vitest.config.ts.
 */
import { vi } from 'vitest';

// Dialogflow, which recognizes nothing by default, and Google Translate, which finds no language
vi.mock(import('../../src/controllers/nluController.ts'), async (importOriginal) => {
  const { detectDialogflowIntent } = await import('./helpers/fakeDialogflow.ts');
  return {
    ...(await importOriginal()),
    detectDialogflowIntent,
    detectLanguageWithGoogle: vi.fn(() => Promise.resolve(null)),
  };
});

// the LLM, whose answers each test scripts
vi.mock(import('../../src/controllers/llmController/providers/index.ts'), async (importOriginal) => {
  const { streamChat } = await import('./helpers/fakeChatProvider.ts');
  return { ...(await importOriginal()), getChatProvider: vi.fn(() => ({ streamChat })) };
});

// the embeddings and Redis: vectors in memory, where the same text always gets the same one
vi.mock(import('../../src/controllers/llmController/embedding.ts'), async (importOriginal) => {
  const { fakeGetEmbedding } = await import('./helpers/fakeVectorStore.ts');
  return { ...(await importOriginal()), getEmbedding: vi.fn(fakeGetEmbedding) };
});
vi.mock('../../src/infra/redis/client.ts', async () => {
  const { fakeRedisClient } = await import('./helpers/fakeVectorStore.ts');
  return { getRedisClient: vi.fn(() => Promise.resolve(fakeRedisClient)) };
});
vi.mock(import('../../src/infra/redis/vectorDocuments.ts'), async (importOriginal) => {
  const fake = await import('./helpers/fakeVectorStore.ts');
  return {
    ...(await importOriginal()),
    deleteVectorDocuments: vi.fn(fake.fakeDeleteVectorDocuments),
    findNearestDocuments: vi.fn(fake.fakeFindNearestDocuments),
    listVectorDocumentIds: vi.fn(fake.fakeListVectorDocumentIds),
  };
});
vi.mock(import('../../src/infra/redis/vectorIndexes.ts'), async (importOriginal) => ({
  ...(await importOriginal()),
  dropLegacyIndexes: vi.fn(() => Promise.resolve()),
  ensureVectorIndexes: vi.fn(() => Promise.resolve({ created: false })),
}));

// the emails, and the DNS that tells whether an address exists: every domain has a mail server
vi.mock(import('../../src/controllers/emailController/index.ts'), () => ({
  sendContactEmail: vi.fn(() => Promise.resolve()),
  sendTestEmail: vi.fn(() => Promise.resolve()),
}));
vi.mock('node:dns/promises', async (importOriginal) => {
  // a test changes the answer of the Resolver through this function
  const resolveMx = vi.fn(() => Promise.resolve([{ exchange: 'mail.example.com', priority: 10 }]));
  return {
    ...(await importOriginal<object>()),
    resolveMx,
    Resolver: class {
      resolveMx = resolveMx;
    },
  };
});

// the location of an IP: unknown
vi.mock(import('../../src/controllers/ipController.ts'), async (importOriginal) => ({
  ...(await importOriginal()),
  getIpData: vi.fn(() => Promise.resolve({ city: null, country: null, region: null })),
}));
