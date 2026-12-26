/** What the tests of the dashboard share: the day it is, and collections that each test finds empty. */
import { beforeAll, beforeEach, vi } from 'vitest';

import { ConversationModel } from '../../../src/models/conversation.ts';
import { LlmLimiterModel } from '../../../src/models/llmLimiter.ts';
import { MessageModel } from '../../../src/models/message/index.ts';
import { UserModel } from '../../../src/models/user.ts';

/** The tests insert documents on these two days: the Sunday between them shows what a day without activity gives. */
export const SATURDAY = new Date('2026-03-14T10:00:00.000Z');
export const MONDAY = new Date('2026-03-16T10:00:00.000Z');

/** Stops the clock on MONDAY at noon, and empties what the dashboard counts before each test. */
export function useEmptyDashboardOnMonday(): void {
  beforeAll(() => {
    vi.useFakeTimers({ now: new Date('2026-03-16T12:00:00.000Z'), toFake: ['Date'] });
  });

  beforeEach(async () => {
    await ConversationModel.collection.deleteMany();
    await LlmLimiterModel.collection.deleteMany();
    await MessageModel.collection.deleteMany();
    await UserModel.collection.deleteMany();
  });
}
