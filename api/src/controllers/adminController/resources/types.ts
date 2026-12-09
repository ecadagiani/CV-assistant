import type { AdminFilterType, AdminResourceName, AdminSort } from '@cv-assistant/contract/admin.ts';
import type { Document, Model, PopulateOptions } from 'mongoose';
import type { z } from 'zod';

/** A MongoDB filter built by the admin, never read from a request as it is. */
export type MongoFilter = Record<string, unknown>;

/** A document of one of the 8 models: its own fields are read with `get`. */
export type AdminDocument = Document;

/** A list filter that is not a path of the document. */
export type ComputedFilter = {
  /** Called with a value its type accepted. */
  toQuery: (value: string) => MongoFilter;
  type: AdminFilterType;
};

/** A write body: only the declared fields, any other refused. */
export type WriteBody = z.ZodObject<z.core.$ZodLooseShape, z.core.$strict>;

/** What the admin routes may do on a collection. An absent operation answers 404. */
export type AdminResource = {
  /** After a successful creation, update or removal. `modified` lists the paths the write changed. */
  afterWrite?: (doc: AdminDocument, change: { modified: readonly string[]; removed: boolean }) => void;
  /** Before save() of a validated document: a throw cancels the write. */
  beforeSave?: (doc: AdminDocument) => Promise<void>;
  /** Filters that are not a path of the document. */
  computedFilters?: Record<string, ComputedFilter>;
  /** The body a creation accepts. Absent: the resource cannot be created. */
  createBody?: WriteBody;
  /** The order of a list whose query names none, shown on its column header by GET /api/admin/meta. */
  defaultSort: AdminSort;
  /** The list filters, by path of the document. */
  filters: Record<string, AdminFilterType>;
  /** The fields a list returns, those of its columns, besides `_id`. */
  listFields: readonly string[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the 8 models have unrelated document types
  model: Model<any, object, any, any>;
  name: AdminResourceName;
  /** Undoes what beforeSave wrote outside MongoDB, when the save of a new document fails after it. */
  onCreateFailed?: (doc: AdminDocument) => Promise<void>;
  remove?: true;
  showPopulate?: PopulateOptions[];
  /** The body an update accepts, any subset of it. Absent: the resource cannot be updated. */
  updateBody?: WriteBody;
};
