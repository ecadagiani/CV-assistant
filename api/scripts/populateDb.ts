/**
 * Fills the database of the environment with a year of random chats, so that the statistics of the admin have data. Each
 * run adds its own: two of them can use up the LLM budget of the current month.
 */
import { addSeconds, eachDayOfInterval, subDays, subYears } from 'date-fns';
import { secondsInDay } from 'date-fns/constants';
import _ from 'lodash';
import mongoose from 'mongoose';

import { IS_PRODUCTION } from '../src/config.ts';
import { initI18n } from '../src/infra/i18n.ts';
import { connectToMongo } from '../src/infra/mongo.ts';
import { mapAsync } from '../src/utils/promise.ts';
import { createRandomChat } from './populateDb/chat.ts';

const MAX_CHATS_PER_DAY = 10;

if (IS_PRODUCTION) throw new Error('Refused in production: random chats would mix with those of the visitors');

await initI18n();
await connectToMongo();

const now = new Date();
for (const day of eachDayOfInterval({ end: subDays(now, 1), start: subYears(now, 1) })) {
  const dates = _.times(_.random(0, MAX_CHATS_PER_DAY), () => addSeconds(day, _.random(0, secondsInDay - 1)));
  await mapAsync(dates, createRandomChat);
  console.info(`${day.toDateString()}: ${String(dates.length)} chats`);
}

await mongoose.disconnect();
