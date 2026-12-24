import type { Request, Response } from 'express';

import type { AdminResource } from '../../../controllers/adminController/resources/types.ts';

import { objectId } from '../../../controllers/adminController/requestSchemas/index.ts';
import { findResource } from '../../../controllers/adminController/resources/index.ts';
import { sendError } from '../errors.ts';

/** Finds the collection that the URL names. Undefined once it has answered 404. */
export function getResourceOr404(req: Request, res: Response): AdminResource | undefined {
  const resource = findResource(String(req.params['resource']));
  if (!resource) sendError(res, 404, 'Unknown resource');
  return resource;
}

/** Reads the id in the URL. Undefined once it has answered 400. */
export function getIdOr400(req: Request, res: Response): string | undefined {
  const { data: id } = objectId.safeParse(req.params['id']);
  if (id === undefined) sendError(res, 400, 'Invalid id');
  return id;
}
