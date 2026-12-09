import type { AdminListResponse } from '@cv-assistant/contract/admin.ts';
import type { Request, Response } from 'express';

import { listQuerySchema } from '../../../controllers/adminController/requestSchemas/index.ts';
import { idOf, resourceOf, sendNotFound } from './params.ts';
import { sendRequestError } from './writeErrors.ts';

/** GET /api/admin/:resource: one page of documents, holding only the list fields of the resource. */
export async function listDocuments(req: Request, res: Response): Promise<void> {
  const resource = resourceOf(req, res);
  if (!resource) return;
  const query = listQuerySchema(resource).safeParse(req.query);
  if (!query.success) {
    sendRequestError(res, query.error);
    return;
  }
  const { filter, limit, skip, sort } = query.data;
  const projection = Object.fromEntries(resource.listFields.map((path) => [path, 1]));
  const [items, total] = await Promise.all([
    resource.model.find(filter, projection).sort(sort).skip(skip).limit(limit).lean(),
    resource.model.countDocuments(filter),
  ]);
  res.json({ items, total } satisfies AdminListResponse<unknown>);
}

/** GET /api/admin/:resource/:id: the whole document, with the references its resource populates. */
export async function showDocument(req: Request, res: Response): Promise<void> {
  const resource = resourceOf(req, res);
  const id = resource && idOf(req, res);
  if (!resource || !id) return;
  const query = resource.model.findById(id);
  if (resource.showPopulate) query.populate(resource.showPopulate);
  const doc: unknown = await query.lean();
  if (doc === null) {
    sendNotFound(res);
    return;
  }
  res.json(doc);
}
