import type { AdminListResponse } from '@cv-assistant/contract/admin.ts';

import { describe, expect, it } from 'vitest';

import { BanModel } from '../../src/models/ban.ts';
import { useAdminApi } from './helpers/adminClient.ts';
import { useTestDatabase } from './helpers/database.ts';

useTestDatabase();
const admin = useAdminApi();

describe('the total of a list', () => {
  it('should count the documents that match the filter, on every page and not in the whole collection', async () => {
    await BanModel.create([
      { reason: 'spam', type: 'IP', value: '10.0.0.1' },
      { reason: 'spam', type: 'IP', value: '10.0.0.2' },
      { reason: 'spam', type: 'COUNTRY', value: 'ZZ' },
    ]);

    const { body } = await admin.json<AdminListResponse<unknown>>('/bans?filters.type=IP&perPage=1');

    expect(body.total).toBe(2);
  });
});
