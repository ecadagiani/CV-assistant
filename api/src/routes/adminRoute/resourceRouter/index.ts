import express from 'express';

import { asyncHandler } from '../middlewares.ts';
import { listDocuments, showDocument } from './read.ts';
import { bulkDelete, createDocument, deleteDocument, updateDocument } from './write.ts';

/**
 * The generic routes of the 8 resources, mounted after the fixed routes (meta, stats, actions), which
 * `/:resource` would otherwise catch. An unknown resource or an undeclared operation answers 404.
 * Avoid passing req.body or req.query to Mongoose: 6 schemas of 8 are `strict: false`, so any unknown
 * field would be written and any operator run. Each handler reads them through a zod schema.
 */
const resourceRouter = express.Router();

resourceRouter.get('/:resource', asyncHandler(listDocuments));
resourceRouter.post('/:resource', asyncHandler(createDocument));
resourceRouter.post('/:resource/bulk-delete', asyncHandler(bulkDelete));
resourceRouter.get('/:resource/:id', asyncHandler(showDocument));
resourceRouter.patch('/:resource/:id', asyncHandler(updateDocument));
resourceRouter.delete('/:resource/:id', asyncHandler(deleteDocument));

export default resourceRouter;
