/**
 * The generic routes of the collections. Avoid passing req.body or req.query to Mongoose: an operator would run, and an
 * unknown field would be ignored without an error. A zod schema reads them first.
 */
import express from 'express';

import { listDocuments, showDocument } from './read.ts';
import { createDocument, deleteDocument, deleteDocuments, updateDocument } from './write.ts';

export const collectionRouter = express.Router();

collectionRouter.get('/:collection', listDocuments);
collectionRouter.post('/:collection', createDocument);
collectionRouter.post('/:collection/bulk-delete', deleteDocuments);
collectionRouter.get('/:collection/:id', showDocument);
collectionRouter.patch('/:collection/:id', updateDocument);
collectionRouter.delete('/:collection/:id', deleteDocument);
