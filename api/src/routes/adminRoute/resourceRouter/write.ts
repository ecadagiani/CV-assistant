import type { AdminBulkDeleteResponse } from '@cv-assistant/contract/admin.ts';
/**
 * The writes of the admin. A write goes parse → new document or findById + set → validate → beforeSave →
 * save → afterWrite, and a removal goes through findOneAndDelete, one document at a time, so that the
 * hooks of the models run: cascades, vectors in Redis.
 * Avoid findOneAndUpdate: it skips the save hooks and does not tell which paths changed.
 */
import type { Request, Response } from 'express';

import type { AdminDocument, AdminResource } from '../../../controllers/adminController/resources/index.ts';

import { bulkDeleteBody } from '../../../controllers/adminController/requestSchemas/index.ts';
import { logError } from '../../../utils/logger/index.ts';
import { idOf, resourceOf, sendNotFound } from './params.ts';
import { sendRequestError } from './writeErrors.ts';

/** Validates, runs the hooks of the resource and saves; answers the saved document, or 400. */
async function saveDocument(
  res: Response,
  resource: AdminResource,
  doc: AdminDocument,
  { modified, status }: { modified: readonly string[]; status: 200 | 201 },
): Promise<void> {
  const isCreation = doc.isNew;
  try {
    await doc.validate();
    await resource.beforeSave?.(doc);
  } catch (error) {
    if (sendRequestError(res, error)) return;
    throw error;
  }
  try {
    await doc.save();
  } catch (error) {
    if (isCreation && resource.onCreateFailed) {
      await resource
        .onCreateFailed(doc)
        .catch((undoError: unknown) => logError({}, 'Admin create undo error', undoError));
    }
    if (sendRequestError(res, error)) return;
    throw error;
  }
  resource.afterWrite?.(doc, { modified, removed: false });
  res.status(status).json(doc);
}

/** POST /api/admin/:resource: 201 with the created document. */
export async function createDocument(req: Request, res: Response): Promise<void> {
  const resource = resourceOf(req, res, 'create');
  if (!resource?.createBody) return;
  const body = resource.createBody.safeParse(req.body);
  if (!body.success) {
    sendRequestError(res, body.error);
    return;
  }
  const doc = new resource.model(body.data) as AdminDocument;
  await saveDocument(res, resource, doc, { modified: Object.keys(body.data), status: 201 });
}

/** PATCH /api/admin/:resource/:id: any subset of the body of the resource; answers the saved document. */
export async function updateDocument(req: Request, res: Response): Promise<void> {
  const resource = resourceOf(req, res, 'update');
  const id = resource && idOf(req, res);
  if (!resource?.updateBody || !id) return;
  const body = resource.updateBody.partial().safeParse(req.body);
  if (!body.success) {
    sendRequestError(res, body.error);
    return;
  }
  const doc = await resource.model.findById<AdminDocument>(id);
  if (!doc) {
    sendNotFound(res);
    return;
  }
  doc.set(body.data);
  // a path set to the value it had is not modified: saving a setting unchanged does not reindex
  await saveDocument(res, resource, doc, { modified: doc.directModifiedPaths(), status: 200 });
}

/** Removes one document through the hooks of its model; false when it did not exist. */
async function removeOne(resource: AdminResource, id: string): Promise<boolean> {
  const doc = await resource.model.findOneAndDelete<AdminDocument>({ _id: id });
  if (!doc) return false;
  resource.afterWrite?.(doc, { modified: [], removed: true });
  return true;
}

/** DELETE /api/admin/:resource/:id: 204, or 404 when the document does not exist. */
export async function deleteDocument(req: Request, res: Response): Promise<void> {
  const resource = resourceOf(req, res, 'remove');
  const id = resource && idOf(req, res);
  if (!resource || !id) return;
  if (await removeOne(resource, id)) res.status(204).end();
  else sendNotFound(res);
}

/** POST /api/admin/:resource/bulk-delete { ids }: removes them one by one, and counts those that existed. */
export async function bulkDelete(req: Request, res: Response): Promise<void> {
  const resource = resourceOf(req, res, 'remove');
  if (!resource) return;
  const body = bulkDeleteBody.safeParse(req.body);
  if (!body.success) {
    sendRequestError(res, body.error);
    return;
  }
  let deleted = 0;
  for (const id of body.data.ids) {
    if (await removeOne(resource, id)) deleted++;
  }
  res.json({ deleted } satisfies AdminBulkDeleteResponse);
}
