/**
 * The generic routes of the collections. Avoid passing req.body or req.query to Mongoose: most models are
 * `strict: false`, so an unknown field would be written and an operator run. A zod schema reads them first.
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
