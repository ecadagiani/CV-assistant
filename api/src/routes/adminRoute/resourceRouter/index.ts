import express from 'express';

import { listDocuments, showDocument } from './read.ts';
import { bulkDelete, createDocument, deleteDocument, updateDocument } from './write.ts';

/**
 * The generic routes of the 8 resources, mounted after the fixed routes (meta, stats, actions), which
 * `/:resource` would otherwise catch. An unknown resource or an undeclared operation answers 404.
 * Avoid passing req.body or req.query to Mongoose: 6 schemas of 8 are `strict: false`, so any unknown
 * field would be written and any operator run. Each handler reads them through a zod schema.
 */
const resourceRouter = express.Router();

resourceRouter.get('/:resource', listDocuments);
resourceRouter.post('/:resource', createDocument);
resourceRouter.post('/:resource/bulk-delete', bulkDelete);
resourceRouter.get('/:resource/:id', showDocument);
resourceRouter.patch('/:resource/:id', updateDocument);
resourceRouter.delete('/:resource/:id', deleteDocument);

export default resourceRouter;
