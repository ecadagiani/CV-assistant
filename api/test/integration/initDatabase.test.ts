/** What the start of the API changes in a database. The settings that it renames: settings.test.ts. */
import { describe, expect, it } from 'vitest';

import { SettingModel } from '../../src/models/setting.ts';
import { UserModel } from '../../src/models/user.ts';
import { initDatabase } from '../../src/startup/index.ts';
import { useTestDatabase } from './helpers/database.ts';

useTestDatabase();

describe('initDatabase', () => {
  it('should drop an index when no model declares it any more', async () => {
    await UserModel.collection.createIndex({ formerField: 1 });

    await initDatabase();

    expect(await UserModel.collection.indexExists('formerField_1')).toBe(false);
  });

  it('should describe a setting to the admin when it adds it', async () => {
    await SettingModel.deleteOne({ key: 'LLM_PROMPT' });

    await initDatabase();

    expect(await SettingModel.findOne({ key: 'LLM_PROMPT' }).lean()).toMatchObject({ description: 'LLM prompt' });
  });
});
