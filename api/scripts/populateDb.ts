import _ from 'lodash';
import mongoose from 'mongoose';

import { DB_HOST, DB_NAME, DB_PASSWORD, DB_PORT, DB_USERNAME } from '../src/config/index.ts';
import initI18n from '../src/infra/i18n/index.ts';
import { createRandomChat } from './populateDb/chat.ts';

// Connect to the database
void mongoose.connect(
  `mongodb://${String(DB_USERNAME)}:${String(DB_PASSWORD)}@${String(DB_HOST)}:${String(DB_PORT)}/${String(DB_NAME)}`,
);

async function populateDb() {
  await initI18n();

  const oneYearAgo = new Date();
  oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);

  const currentDate = new Date(oneYearAgo);
  while (currentDate <= yesterday) {
    const numChats = _.random(0, 10); // Random number of chats between 0 and 10
    for (let j = 0; j < numChats; j++) {
      const randomHour = Math.floor(Math.random() * 24);
      const randomMinute = Math.floor(Math.random() * 60);
      const randomSecond = Math.floor(Math.random() * 60);
      const randomDate = new Date(currentDate);
      randomDate.setHours(randomHour, randomMinute, randomSecond);
      await createRandomChat(randomDate);
    }
    currentDate.setDate(currentDate.getDate() + 1);
  }
  await mongoose.connection.close();
}

populateDb().catch((error: unknown) => {
  console.error(error);
});
