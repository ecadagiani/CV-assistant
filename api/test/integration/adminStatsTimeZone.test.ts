/** The dashboard of a server that is not on UTC time: its daily series still hold whole UTC days. */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { getStats } from '../../src/controllers/dbController/stats/index.ts';
import { ConversationModel } from '../../src/models/conversation.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import { UserModel } from '../../src/models/user.ts';
import { useTestDatabase } from './helpers/database.ts';

useTestDatabase();

/** The daily series, and how far back each one goes. */
const SERIES = [
  ['averageConversationLengthPerDayEvolution', 'year'],
  ['originPerDayEvolution', 'threeMonths'],
  ['nbFallbackNErrorPerDayEvolution', 'month'],
  ['nbUserAskContactPerDayEvolution', 'threeMonths'],
  ['nbNewUserPerDayEvolution', 'year'],
  ['nbLiveConversationPerDayEvolutionLastYear', 'year'],
  ['nbLiveConversationPerDayEvolutionLastMonth', 'month'],
  ['nbQuestionIdPerDayEvolution', 'threeMonths'],
  ['nbResponseIdPerDayEvolution', 'threeMonths'],
  ['messageProcessDurationPerDayEvolution', 'month'],
  ['nbLlmResponsePerDayEvolution', 'threeMonths'],
  ['pricePerDayEvolution', 'month'],
] as const;

/** Stores a visit of now that every series counts, so that each one holds a real day beside those that it fills. */
async function storeVisit(): Promise<void> {
  const now = new Date();
  const dates = { createdAt: now, receivedAt: now, repliedAt: now, updatedAt: now };
  const conversation = await ConversationModel.collection.insertOne({ ...dates, messages: [], origin: 'linkedin' });
  await UserModel.collection.insertOne({ ...dates, conversations: [conversation.insertedId] });
  await MessageModel.collection.insertMany(
    ['R_CONTACT_SIMPLE', 'R_LLM', 'R_FALLBACK'].map((responseId) => ({
      ...dates,
      conversation: conversation.insertedId,
      intent: { displayName: 'greeting' },
      questionId: 'Q_GREETING',
      responseId,
    })),
  );
}

describe.each([
  // UTC-11, where both times below are on 16 March in UTC
  {
    firstDays: { month: '2026-02-16', threeMonths: '2025-12-16', year: '2025-03-16' },
    minutesBehindUtc: 660,
    timeZone: 'Pacific/Pago_Pago',
  },
  // UTC+14, where both are on 15 March in UTC
  {
    firstDays: { month: '2026-02-15', threeMonths: '2025-12-15', year: '2025-03-15' },
    minutesBehindUtc: -840,
    timeZone: 'Pacific/Kiritimati',
  },
])('the dashboard of a server in $timeZone', ({ firstDays, minutesBehindUtc, timeZone }) => {
  beforeAll(() => {
    vi.stubEnv('TZ', timeZone); // Node applies it to the dates created from now on
    vi.useFakeTimers({ toFake: ['Date'] });
  });

  afterAll(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it.each([
    ['just after midnight', '2026-03-16T00:30'],
    ['just before midnight', '2026-03-15T23:30'],
  ])(
    'should start each series on its first UTC day, and give no day twice, when it is %s there',
    async (_time, now) => {
      vi.setSystemTime(new Date(now)); // without a Z, this is local time
      expect(new Date().getTimezoneOffset()).toBe(minutesBehindUtc);
      await storeVisit();

      const stats = await getStats();

      const actual = SERIES.map(([name]) => {
        const days = stats[name]?.map(({ date }) => date) ?? [];
        return { firstDay: days[0], hasEachDayOnce: new Set(days).size === days.length, name };
      });
      const expected = SERIES.map(([name, window]) => ({ firstDay: firstDays[window], hasEachDayOnce: true, name }));
      expect(actual).toStrictEqual(expected);
    },
  );
});
