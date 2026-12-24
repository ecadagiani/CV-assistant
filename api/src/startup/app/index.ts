import cors from 'cors';
import express from 'express';
import helmet from 'helmet';

import { FRONT_URL, IS_PRODUCTION, RESOURCES_DIR } from '../../config/index.ts';
import router from '../../routes/index.ts';

/** The Express app: the routes under /api, the files of the resources, and the builds of the admin and the client. */
function createApp() {
  // file deepcode ignore UseCsurfForExpress: the admin session cookie is SameSite=Strict, and the admin routes refuse a cross-origin write (src/routes/adminRoute)
  const app = express();

  if (IS_PRODUCTION) {
    // in production, we use nginx as a reverse proxy, put true to use X-Forwarded-For to get the real IP
    app.set('trust proxy', true);
  }

  app.use(
    helmet({
      crossOriginResourcePolicy: {
        policy: 'same-site',
      },
    }),
  );

  // What the client reads from another origin in dev. Not the pages and their files: cors() adds `Vary: Origin`, and
  // WebKit then downloads a preloaded font twice, since it sends that header for the preload and not for the CSS.
  app.use(['/api', '/images', '/documents'], cors({ origin: [FRONT_URL] }));

  app.use(express.json());

  app.use('/api', router);

  app.use('/images', express.static(`${RESOURCES_DIR}/images`));
  app.use('/documents', express.static(`${RESOURCES_DIR}/documents`));
  // the admin SPA (built from admin/ in the production image): public static files, its data comes from /api/admin
  app.use('/admin', express.static('admin-build'));
  app.use('/', express.static('client-build'));

  return app;
}

export default createApp;
