/**
 * The generic routes of the collections. Avoid passing req.body or req.query to Mongoose: most models are
 * `strict: false`, so an unknown field would be written and an operator run. A zod schema reads them first.
 */
import express from 'express';

import { listDocuments, showDocument } from './read.ts';
import { createDocument, deleteDocument, deleteDocuments, updateDocument } from './write.ts';

export const resourceRouter = express.Router();

resourceRouter.get('/:resource', listDocuments);
resourceRouter.post('/:resource', createDocument);
resourceRouter.post('/:resource/bulk-delete', deleteDocuments);
resourceRouter.get('/:resource/:id', showDocument);
resourceRouter.patch('/:resource/:id', updateDocument);
resourceRouter.delete('/:resource/:id', deleteDocument);
