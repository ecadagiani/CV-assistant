import type { AdminWriteError } from '@cv-assistant/contract/admin.ts';
import type { Request, Response } from 'express';

import type { AdminResource } from '../../../controllers/adminController/resources/index.ts';

import { objectId } from '../../../controllers/adminController/requestSchemas/index.ts';
import { findResource } from '../../../controllers/adminController/resources/index.ts';

/** What a route does on its resource, when the resource must declare it. */
type Operation = 'create' | 'remove' | 'update';

function isDeclared(resource: AdminResource, operation: Operation | undefined): boolean {
  switch (operation) {
    case 'create':
      return resource.createBody !== undefined;
    case 'remove':
      return resource.remove === true;
    case undefined:
      return true;
    case 'update':
      return resource.updateBody !== undefined;
  }
}

/** The resource the URL names; undefined after a 404 for an unknown resource or an undeclared operation. */
export function resourceOf(req: Request, res: Response, operation?: Operation): AdminResource | undefined {
  const name = req.params['resource'];
  // an array only for a wildcard parameter, which no admin route has
  const resource = findResource(typeof name === 'string' ? name : '');
  if (!resource) {
    res.status(404).json({ error: 'Unknown resource' } satisfies AdminWriteError);
    return undefined;
  }
  if (!isDeclared(resource, operation)) {
    res.status(404).json({ error: `No ${String(operation)} on ${resource.name}` } satisfies AdminWriteError);
    return undefined;
  }
  return resource;
}

/** The `:id` of the URL; undefined after a 400 when it is not a MongoDB id. */
export function idOf(req: Request, res: Response): string | undefined {
  const parsed = objectId.safeParse(req.params['id']);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid id' } satisfies AdminWriteError);
    return undefined;
  }
  return parsed.data;
}

export function sendNotFound(res: Response): void {
  res.status(404).json({ error: 'Document not found' } satisfies AdminWriteError);
}
