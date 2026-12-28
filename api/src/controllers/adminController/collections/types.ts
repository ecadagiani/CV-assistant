import type { AdminCollectionName, AdminFilterType, AdminSort } from '@cv-assistant/contract/admin.ts';
import type { Document, Model, PopulateOptions } from 'mongoose';
import type { z } from 'zod';

/** Written by the code of the admin, never read from a request as it is. */
export type MongoFilter = Record<string, unknown>;

/** A document of any collection: `get` reads its fields. */
export type AdminDocument = Document;

/** A filter that is not a path of the document: the query behind each of its values. */
export type ComputedFilter = { queries: Record<string, MongoFilter>; type: AdminFilterType };

/** Avoid `refine` on it: an update accepts a part of the body, and `partial()` throws on a refined schema. */
type WriteBodySchema = z.ZodObject<z.core.$ZodLooseShape, z.core.$strict>;

/** What the admin can do with a collection, besides showing and deleting its documents. */
export type AdminCollection = {
  /** Runs after a creation, an update or a deletion. After a deletion, `modifiedPaths` is empty. */
  afterWrite?: (doc: AdminDocument, modifiedPaths: readonly string[]) => void;
  /** Runs on a valid document before its save, which it cancels when it throws. */
  beforeSave?: (doc: AdminDocument) => Promise<void> | void;
  computedFilters?: Record<string, ComputedFilter>;
  /** Without it, the admin cannot create a document. */
  createBodySchema?: WriteBodySchema;
  /** The order of a list when the request asks for none. */
  defaultSort: AdminSort;
  /** By path of the document. */
  filters: Record<string, AdminFilterType>;
  /** The paths that a list shows, besides `_id`. */
  listFields: readonly string[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the models have unrelated document types
  model: Model<any, object, any, any>;
  name: AdminCollectionName;
  /** Undoes what `beforeSave` wrote outside MongoDB, when the save of a new document then fails. */
  onCreateFailed?: (doc: AdminDocument) => Promise<void>;
  /**
   * The paths hidden from the read key when it shows one document: they would let it do more than read. Avoid naming one
   * in `listFields` or `filters`, and give every populated document a `select` without it: none of them applies this.
   */
  sessionOnlyFields?: readonly string[];
  /** The documents that come with one document when it is shown. */
  showPopulate?: PopulateOptions[];
  /** Without it, the admin cannot update a document. */
  updateBodySchema?: WriteBodySchema;
};
