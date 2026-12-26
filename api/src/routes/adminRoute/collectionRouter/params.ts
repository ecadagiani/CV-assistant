import type { Request, Response } from 'express';

import type { AdminCollection } from '../../../controllers/adminController/collections/types.ts';

import { findCollection } from '../../../controllers/adminController/collections/index.ts';
import { objectId } from '../../../controllers/adminController/requestSchemas/index.ts';
import { sendError } from '../errors.ts';

/** Finds the collection that the URL names. Undefined once it has answered 404. */
export function getCollectionOr404(req: Request, res: Response): AdminCollection | undefined {
  const collection = findCollection(String(req.params['collection']));
  if (!collection) sendError(res, 404, 'Unknown collection');
  return collection;
}

/** Reads the id in the URL. Undefined once it has answered 400. */
export function getIdOr400(req: Request, res: Response): string | undefined {
  const { data: id } = objectId.safeParse(req.params['id']);
  if (id === undefined) sendError(res, 400, 'Invalid id');
  return id;
}
