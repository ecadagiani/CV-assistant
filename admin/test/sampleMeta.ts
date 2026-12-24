/** What GET /api/admin/meta answers, with the filters of the bans alone. */
import type { AdminMeta } from '@cv-assistant/contract/admin.ts';

import { DEFAULT_SORTS } from './defaultSorts';

export const SAMPLE_META: AdminMeta = {
  defaultSorts: DEFAULT_SORTS,
  filters: {
    bans: { active: 'boolean', value: 'text' },
    conversations: {},
    knowledges: {},
    'llm-limiters': {},
    messages: {},
    'semantic-caches': {},
    settings: {},
    users: {},
  },
  frontUrl: 'https://chat.example',
};
