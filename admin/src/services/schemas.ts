/** What the admin API answers. `matches` ties a schema to its type in the contract. Of a document, only the `_id` is checked. */
import { z } from 'zod';

import type {
  AdminBulkDeleteResponse,
  AdminDocuments,
  AdminFilterType,
  AdminMeta,
  AdminNearestResponse,
  AdminResourceName,
  AdminShowDocuments,
  AdminSort,
  AdminWriteError,
} from '@cv-assistant/contract/admin.ts';

import { matches } from '@cv-assistant/contract/schema.ts';

export const resourceNameSchema = matches<AdminResourceName>()(
  z.enum(['bans', 'conversations', 'knowledges', 'llm-limiters', 'messages', 'semantic-caches', 'settings', 'users']),
);

const filterTypeSchema = matches<AdminFilterType>()(
  z.union([
    z.enum(['boolean', 'date', 'id', 'number', 'text']),
    z.strictObject({ enum: z.array(z.string()).readonly() }),
  ]),
);

const sortSchema = matches<AdminSort>()(z.strictObject({ by: z.string(), direction: z.enum(['asc', 'desc']) }));

export const metaSchema = matches<AdminMeta>()(
  z.strictObject({
    defaultSorts: z.record(resourceNameSchema, sortSchema),
    filters: z.record(resourceNameSchema, z.record(z.string(), filterTypeSchema)),
    frontUrl: z.string(),
  }),
);

export const writeErrorSchema = matches<AdminWriteError>()(
  z.strictObject({ error: z.string(), fields: z.record(z.string(), z.string()).optional() }),
);

export const nearestSchema = matches<AdminNearestResponse>()(
  z.strictObject({
    nearest: z.array(z.strictObject({ _id: z.string(), question: z.string(), score: z.number() })),
    totalTokens: z.number(),
  }),
);

export const bulkDeleteSchema = matches<AdminBulkDeleteResponse>()(z.strictObject({ deleted: z.number() }));

/** An answer without a body. */
export const noContentSchema = z.undefined();

/** A document of a list, or the answer to a write. */
export type AdminDocument = AdminDocuments[AdminResourceName];
/** A document on its page: a user holds its conversations, a conversation its messages. */
export type AdminShowDocument = AdminShowDocuments[AdminResourceName];

// a document older than its model may lack a field, and must still show. The casts give it the type of the contract,
// where every field but `_id` is optional
const identifiedSchema = z.looseObject({ _id: z.string() });
export const documentSchema = identifiedSchema as unknown as z.ZodType<AdminDocument>;
export const showDocumentSchema = identifiedSchema as unknown as z.ZodType<AdminShowDocument>;

export const listSchema = z.strictObject({ items: z.array(documentSchema), total: z.number() });
