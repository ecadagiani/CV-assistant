/**
 * The days of the dashboard (src/controllers/dbController/stats) on a server whose clock is not UTC: the
 * series name their days by UTC date, so their windows must start at UTC midnight.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { getStats } from '../../src/controllers/dbController/stats/index.ts';
import { ConversationModel } from '../../src/models/conversation.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import { UserModel } from '../../src/models/user.ts';
import { useTestDatabase } from './helpers/database.ts';

useTestDatabase();

type Stats = Awaited<ReturnType<typeof getStats>>;
type Window = 'month' | 'threeMonths' | 'year';

/** The series of the dashboard and the window each one covers. */
const SERIES: [keyof Stats, Window][] = [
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
];

/** A document in every series at the current (fake) instant, so that each series has a real day to clash with. */
async function insertActivity(): Promise<void> {
  const now = new Date();
  const dates = { createdAt: now, receivedAt: now, repliedAt: now, updatedAt: now };
  const conversation = await ConversationModel.collection.insertOne({ ...dates, messages: [], origin: 'linkedin' });
  await UserModel.collection.insertOne({ ...dates, conversations: [conversation.insertedId] });
  await MessageModel.collection.insertMany(
    [RESPONSE_ID.R_CONTACT_SIMPLE, RESPONSE_ID.R_LLM, RESPONSE_ID.R_FALLBACK].map((responseId) => ({
      ...dates,
      conversation: conversation.insertedId,
      intent: { displayName: 'greeting' },
      questionId: 'Q_GREETING',
      responseId,
    })),
  );
}

describe.each([
  // UTC-11: local midnight is 11:00 UTC, so both clocks below fall on 16 March in UTC
  {
    offsetMinutes: 660,
    timeZone: 'Pacific/Pago_Pago',
    windows: { month: '2026-02-16', threeMonths: '2025-12-16', year: '2025-03-16' },
  },
  // UTC+14: local midnight is 10:00 UTC the day before, so both clocks fall on 15 March in UTC
  {
    offsetMinutes: -840,
    timeZone: 'Pacific/Kiritimati',
    windows: { month: '2026-02-15', threeMonths: '2025-12-15', year: '2025-03-15' },
  },
] as const)('getStats with the server clock in $timeZone', ({ offsetMinutes, timeZone, windows }) => {
  const previousTimeZone = process.env['TZ'];

  beforeAll(() => {
    // Node applies a new TZ to the Dates created after it
    process.env['TZ'] = timeZone;
    vi.useFakeTimers({ toFake: ['Date'] });
  });

  afterAll(() => {
    vi.useRealTimers();
    if (previousTimeZone === undefined) delete process.env['TZ'];
    else process.env['TZ'] = previousTimeZone;
  });

  // in local time, read once the time zone of the case is set
  it.each([
    ['just after local midnight', () => new Date(2026, 2, 16, 0, 30)],
    ['just before local midnight', () => new Date(2026, 2, 15, 23, 30)],
  ])('starts each series on the first day of its window, each day once, %s', async (_case, clock) => {
    vi.setSystemTime(clock());
    expect(new Date().getTimezoneOffset()).toBe(offsetMinutes); // the time zone is the one of the case
    await insertActivity();

    const stats = await getStats();

    // per series: its first day, and how many of its days are repeated
    const days = (name: keyof Stats) => (stats[name] as { date: string }[]).map((day) => day.date);
    const actual = SERIES.map(([name]) => [name, days(name)[0], days(name).length - new Set(days(name)).size]);
    expect(actual).toStrictEqual(SERIES.map(([name, window]) => [name, windows[window], 0]));
  });
});
