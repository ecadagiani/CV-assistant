/**
 * The query string of a list, such as
 * `?page=2&perPage=20&sortBy=createdAt&direction=desc&filters.responseId=R_LLM&filters.createdAt.from=2026-11-01`.
 */
import type { AdminFilterType } from '@cv-assistant/contract/admin.ts';

import _ from 'lodash';
import mongoose from 'mongoose';
import { z } from 'zod';

import type { AdminCollection, MongoFilter } from '../collections/types.ts';

import { objectId } from './index.ts';

type ListQuery = { filter: MongoFilter; limit: number; skip: number; sort: Record<string, -1 | 1> };

const MAX_PER_PAGE = 100;
const DAY_MS = 24 * 60 * 60 * 1000;

const positiveInteger = z
  .string()
  .regex(/^[1-9]\d{0,8}$/, 'Expected a positive integer')
  .transform(Number);

/** Lists the filters of a collection, by their name in `filters.<name>`. */
export function getFilterTypes(collection: AdminCollection): Record<string, AdminFilterType> {
  return { ...collection.filters, ..._.mapValues(collection.computedFilters, 'type') };
}

/** The schema of the query string that lists a collection. It refuses any other parameter. */
export const listQuerySchema = _.memoize((collection: AdminCollection): z.ZodType<ListQuery> => {
  const { computedFilters = {}, defaultSort, filters, listFields } = collection;
  const sortableFields = ['_id', ...listFields, ...Object.keys(filters)];

  const conditions: Record<string, z.ZodType<MongoFilter | undefined>> = {};
  for (const [path, type] of Object.entries(filters)) {
    for (const [name, schema] of Object.entries(filterParameters(path, type))) {
      conditions[`filters.${name}`] = optional(schema.transform((condition) => ({ [path]: condition })));
    }
  }
  for (const [name, { queries }] of Object.entries(computedFilters)) {
    conditions[`filters.${name}`] = optional(z.enum(Object.keys(queries)).transform((value) => queries[value]));
  }

  return z
    .strictObject({
      ...conditions,
      direction: optional(z.enum(['asc', 'desc'])),
      page: optional(positiveInteger),
      perPage: optional(positiveInteger),
      sortBy: optional(z.enum(sortableFields)),
    })
    .transform(
      ({ direction = defaultSort.direction, page = 1, perPage = 20, sortBy = defaultSort.by, ...parsedFilters }) => {
        const $and = _.compact(Object.values(parsedFilters));
        const limit = Math.min(perPage, MAX_PER_PAGE);
        const order = direction === 'asc' ? 1 : -1;
        return {
          filter: $and.length > 0 ? { $and } : {},
          limit,
          skip: (page - 1) * limit,
          // _id breaks the ties, so that a page never repeats a document of the previous one
          // eslint-disable-next-line perfectionist/sort-objects -- MongoDB sorts by the keys in their order
          sort: { [sortBy]: order, _id: order },
        };
      },
    );
});

/** An empty parameter is a missing one. */
function optional<Output>(schema: z.ZodType<Output, string>) {
  return z
    .string()
    .transform((value) => value || undefined)
    .pipe(schema.optional())
    .optional();
}

/** The parameters of a filter. Each schema reads the value and gives the condition that it puts on the path. */
function filterParameters(path: string, type: AdminFilterType): Record<string, z.ZodType<unknown, string>> {
  if (typeof type === 'object') return { [path]: z.enum(type.enum) };
  switch (type) {
    case 'boolean':
      return { [path]: z.enum(['false', 'true']).transform((value) => value === 'true') };
    case 'date':
      // whole UTC days, the last one included
      return {
        [`${path}.from`]: z.iso.date().transform((day) => ({ $gte: new Date(day) })),
        [`${path}.to`]: z.iso.date().transform((day) => ({ $lt: new Date(Date.parse(day) + DAY_MS) })),
      };
    case 'id':
      return { [path]: objectId.transform((id) => new mongoose.Types.ObjectId(id)) };
    case 'number':
      return {
        [path]: z
          .string()
          .refine((value) => value.trim() === value && Number.isFinite(Number(value)), 'Expected a number')
          .transform(Number),
      };
    case 'text':
      return { [path]: z.string().transform((text) => ({ $options: 'i', $regex: _.escapeRegExp(text) })) };
  }
}
