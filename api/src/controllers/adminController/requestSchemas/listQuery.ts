import type { AdminFilterType } from '@cv-assistant/contract/admin.ts';

/**
 * The query string of GET /api/admin/:resource, for example
 * `?page=2&perPage=20&sortBy=createdAt&direction=desc&filters.responseId=R_LLM&filters.createdAt.from=2026-11-01`.
 */
import _ from 'lodash';
import mongoose from 'mongoose';
import { z } from 'zod';

import type { AdminResource, MongoFilter } from '../resources/types.ts';

export type ListQuery = { filter: MongoFilter; limit: number; skip: number; sort: Record<string, -1 | 1> };

const DEFAULT_PER_PAGE = 20;
const MAX_PER_PAGE = 100;
const DAY_MS = 24 * 60 * 60 * 1000;

const positiveInteger = z.string().regex(/^[1-9]\d{0,8}$/, 'Expected a positive integer');

/** Every list filter of a resource, by its name in `filters.<name>`: the paths, then the computed filters. */
export function declaredFilters(resource: AdminResource): Record<string, AdminFilterType> {
  return { ...resource.filters, ..._.mapValues(resource.computedFilters ?? {}, 'type') };
}

/** The schema of one filter value. An empty value is accepted, and ignored. */
function filterValue(type: AdminFilterType): z.ZodType<string | undefined> {
  if (typeof type === 'object') {
    return z
      .string()
      .refine((value) => value === '' || type.enum.includes(value), 'Unknown value')
      .optional();
  }
  switch (type) {
    case 'boolean':
      return z.enum(['', 'false', 'true']).optional();
    case 'date':
      return z.literal('').or(z.iso.date()).optional();
    case 'id':
      return z
        .string()
        .refine((value) => value === '' || mongoose.isObjectIdOrHexString(value), 'Invalid id')
        .optional();
    case 'number':
      return z
        .string()
        .refine((value) => value.trim() === value && Number.isFinite(Number(value)), 'Expected a number')
        .optional();
    case 'text':
      return z.string().optional();
  }
}

/** The condition of a filter that is not a date. */
function condition(type: Exclude<AdminFilterType, 'date'>, value: string): unknown {
  if (typeof type === 'object') return value;
  switch (type) {
    case 'boolean':
      return value === 'true';
    case 'id':
      return new mongoose.Types.ObjectId(value);
    case 'number':
      return Number(value);
    case 'text':
      return { $options: 'i', $regex: _.escapeRegExp(value) };
  }
}

/** From the start of the `from` day to the end of the `to` day, in UTC. Undefined without either. */
function dateRange(from: string | undefined, to: string | undefined): MongoFilter | undefined {
  if (from === undefined && to === undefined) return undefined;
  return {
    ...(from !== undefined && { $gte: new Date(`${from}T00:00:00.000Z`) }),
    ...(to !== undefined && { $lt: new Date(Date.parse(`${to}T00:00:00.000Z`) + DAY_MS) }),
  };
}

function toListQuery(resource: AdminResource, query: Record<string, string | undefined>): ListQuery {
  const read = (key: string): string | undefined => (query[key] === '' ? undefined : query[key]);
  const conditions: MongoFilter[] = [];
  for (const [path, type] of Object.entries(resource.filters)) {
    if (type === 'date') {
      const range = dateRange(read(`filters.${path}.from`), read(`filters.${path}.to`));
      if (range) conditions.push({ [path]: range });
    } else {
      const value = read(`filters.${path}`);
      if (value !== undefined) conditions.push({ [path]: condition(type, value) });
    }
  }
  for (const [name, { toQuery }] of Object.entries(resource.computedFilters ?? {})) {
    const value = read(`filters.${name}`);
    if (value !== undefined) conditions.push(toQuery(value));
  }

  const perPage = Math.min(Number(read('perPage') ?? DEFAULT_PER_PAGE), MAX_PER_PAGE);
  const by = read('sortBy') ?? resource.defaultSort.by;
  const order = (read('direction') ?? resource.defaultSort.direction) === 'asc' ? 1 : -1;
  return {
    // each condition apart: a computed filter and a direct filter on the same path both apply
    filter: conditions.length > 0 ? { $and: conditions } : {},
    limit: perPage,
    skip: (Number(read('page') ?? 1) - 1) * perPage,
    // _id breaks the ties, so that a page never repeats a document of the previous one
    // eslint-disable-next-line perfectionist/sort-objects -- MongoDB sorts by the keys in their order
    sort: by === '_id' ? { _id: order } : { [by]: order, _id: order },
  };
}

function buildListQuerySchema(resource: AdminResource): z.ZodType<ListQuery> {
  const sortable = new Set(['_id', ...resource.listFields, ...Object.keys(resource.filters)]);
  const shape: Record<string, z.ZodType<string | undefined>> = {
    direction: z.enum(['', 'asc', 'desc']).optional(),
    page: z.literal('').or(positiveInteger).optional(),
    perPage: z.literal('').or(positiveInteger).optional(),
    sortBy: z
      .string()
      .refine((value) => value === '' || sortable.has(value), 'Not a sortable field')
      .optional(),
  };
  for (const [name, type] of Object.entries(declaredFilters(resource))) {
    const keys = type === 'date' ? [`filters.${name}.from`, `filters.${name}.to`] : [`filters.${name}`];
    for (const key of keys) shape[key] = filterValue(type);
  }
  // strict: an unknown parameter is refused, and every value is a string, never the array or the object
  // that the query parser makes of `page=1&page=2` or `filters.key[$ne]=x`
  return z.strictObject(shape).transform((query) => toListQuery(resource, query));
}

const schemas = new WeakMap<AdminResource, z.ZodType<ListQuery>>();

/** The schema of the list parameters of a resource, built from its declared filters and kept. */
export function listQuerySchema(resource: AdminResource): z.ZodType<ListQuery> {
  let schema = schemas.get(resource);
  if (!schema) {
    schema = buildListQuerySchema(resource);
    schemas.set(resource, schema);
  }
  return schema;
}
