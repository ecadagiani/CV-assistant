import cors from 'cors';
import express from 'express';
import helmet from 'helmet';

import { FRONT_URL, IS_PRODUCTION, RESOURCES_DIR } from '../config.ts';
import { apiRouter } from '../routes/index.ts';

/** The routes under /api, the files of the resources, and the builds of the admin and of the site. */
export function createApp() {
  // file deepcode ignore UseCsurfForExpress: the session cookie is SameSite=Strict, and the admin refuses a cross-origin write
  const app = express();
  // nginx writes the address of the visitor in X-Forwarded-For. Without it, anyone could write that header
  if (IS_PRODUCTION) app.set('trust proxy', true);

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));
  // Only what the site reads from another origin in dev. cors() adds `Vary: Origin`, which would make WebKit download the
  // preloaded fonts of a page twice: it sends that header for the preload, not for the CSS
  app.use(['/api', '/images', '/documents'], cors({ origin: [FRONT_URL] }));
  app.use(express.json());

  app.use('/api', apiRouter);
  app.use('/images', express.static(`${RESOURCES_DIR}/images`));
  app.use('/documents', express.static(`${RESOURCES_DIR}/documents`));
  app.use('/admin', express.static('admin-build'));
  app.use('/', express.static('client-build'));
  return app;
}
