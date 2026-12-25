import type { AdminListResponse } from '@cv-assistant/contract/admin.ts';
import type { Request, Response } from 'express';

import { listQuerySchema } from '../../../controllers/adminController/requestSchemas/listQuery.ts';
import { sendNotFound, sendRequestError } from '../errors.ts';
import { getIdOr400, getResourceOr404 } from './params.ts';

/** Answers one page of documents, with only the fields that the list shows. */
export async function listDocuments(req: Request, res: Response): Promise<void> {
  const resource = getResourceOr404(req, res);
  if (!resource) return;
  const query = listQuerySchema(resource).safeParse(req.query);
  if (!query.success) {
    sendRequestError(res, query.error);
    return;
  }
  const { filter, limit, skip, sort } = query.data;
  const [items, total] = await Promise.all([
    resource.model.find(filter, resource.listFields.join(' ')).sort(sort).skip(skip).limit(limit).lean(),
    resource.model.countDocuments(filter),
  ]);
  res.json({ items, total } satisfies AdminListResponse<unknown>);
}

/** Answers a whole document, with the documents that its collection populates. */
export async function showDocument(req: Request, res: Response): Promise<void> {
  const resource = getResourceOr404(req, res);
  const id = resource && getIdOr400(req, res);
  if (!resource || !id) return;
  const query = resource.model.findById(id);
  if (resource.showPopulate) query.populate(resource.showPopulate);
  const doc: unknown = await query.lean();
  if (doc) res.json(doc);
  else sendNotFound(res);
}
