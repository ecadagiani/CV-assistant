/**
 * Validation of what the admin API answers. Each envelope schema is checked against its contract type by
 * `matches`, so the two cannot drift apart. A document is checked on its `_id` only: 6 collections of 8 are
 * `strict: false`, and an old document must still show instead of breaking its page.
 */
import { z } from 'zod';

import type {
  AdminBulkDeleteResponse,
  AdminDocuments,
  AdminFilterType,
  AdminMeta,
  AdminNearestResponse,
  AdminResourceName,
  AdminShowDocuments,
  AdminWriteError,
} from '@cv-assistant/contract/admin.ts';

import { matches } from 'src/utils/schema';

// the dashboard reads it from here, like every other schema of a response
export { statsSchema } from './statsSchema.ts';

/** A list item, a write response: the document of any resource, holding only `_id` for sure. */
export type AdminDocument = AdminDocuments[AdminResourceName];
/** GET /api/admin/:resource/:id: users and conversations come with their references populated. */
export type AdminShowDocument = AdminShowDocuments[AdminResourceName];

const filterTypeSchema = matches<AdminFilterType>()(
  z.union([
    z.enum(['boolean', 'date', 'id', 'number', 'text']),
    z.strictObject({ enum: z.array(z.string()).readonly() }),
  ]),
);

const filtersSchema = z.record(z.string(), filterTypeSchema);
const sortSchema = z.strictObject({ by: z.string(), direction: z.enum(['asc', 'desc']) });

/** A value for each resource. */
const perResource = <Schema extends z.ZodType>(schema: Schema) =>
  z.strictObject({
    bans: schema,
    conversations: schema,
    knowledges: schema,
    'llm-limiters': schema,
    messages: schema,
    'semantic-caches': schema,
    settings: schema,
    users: schema,
  });

export const metaSchema = matches<AdminMeta>()(
  z.strictObject({ defaultSorts: perResource(sortSchema), filters: perResource(filtersSchema), frontUrl: z.string() }),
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

/** A 202 or a 204: no body. */
export const noContentSchema = z.undefined();

const looseDocumentSchema = z.looseObject({ _id: z.string() });

// The only cast of a document: the schema checks `_id`, the contract types the rest, and every field render
// accepts a missing value. Not checked with `matches`, which refuses `z.looseObject`.
export const documentSchema = looseDocumentSchema as unknown as z.ZodType<AdminDocument>;
export const showDocumentSchema = looseDocumentSchema as unknown as z.ZodType<AdminShowDocument>;

export const listSchema = z.strictObject({ items: z.array(documentSchema), total: z.number() });
