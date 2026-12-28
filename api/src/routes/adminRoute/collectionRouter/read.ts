import type { AdminListResponse } from '@cv-assistant/contract/admin.ts';
import type { Request, Response } from 'express';

import { listQuerySchema } from '../../../controllers/adminController/requestSchemas/listQuery.ts';
import { sendNotFound, sendRequestError } from '../errors.ts';
import { isOpenedWithReadKey } from '../middlewares.ts';
import { getCollectionOr404, getIdOr400 } from './params.ts';

/** Answers one page of documents, with only the fields that the list shows. */
export async function listDocuments(req: Request, res: Response): Promise<void> {
  const collection = getCollectionOr404(req, res);
  if (!collection) return;
  const query = listQuerySchema(collection).safeParse(req.query);
  if (!query.success) {
    sendRequestError(res, query.error);
    return;
  }
  const { filter, limit, skip, sort } = query.data;
  const [items, total] = await Promise.all([
    collection.model.find(filter, collection.listFields.join(' ')).sort(sort).skip(skip).limit(limit).lean(),
    collection.model.countDocuments(filter),
  ]);
  res.json({ items, total } satisfies AdminListResponse<unknown>);
}

/** Answers a whole document, with the documents that its collection populates. */
export async function showDocument(req: Request, res: Response): Promise<void> {
  const collection = getCollectionOr404(req, res);
  const id = collection && getIdOr400(req, res);
  if (!collection || !id) return;
  const hiddenFields = isOpenedWithReadKey(res) ? (collection.sessionOnlyFields ?? []) : [];
  const query = collection.model.findById(id, hiddenFields.map((path) => `-${path}`).join(' '));
  if (collection.showPopulate) query.populate(collection.showPopulate);
  const doc: unknown = await query.lean();
  if (doc) res.json(doc);
  else sendNotFound(res);
}
