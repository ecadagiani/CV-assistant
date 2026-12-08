import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import helmet from 'helmet';
import { createServer } from 'http';

import { startAdminJS } from './src/admin/admin.ts';
import createSocket from './src/chat/index.ts';
import { ADMIN_ROOT_PATH, FRONT_URL, IS_PRODUCTION, PORT, RESOURCES_DIR } from './src/config/index.ts';
import router from './src/routes/index.ts';
import { startServices } from './src/startup/index.ts';
import { logError, logInfo } from './src/utils/logger/index.ts';

dotenv.config({ quiet: true });

// file deepcode ignore UseCsurfForExpress: the admin session cookie is SameSite=Strict, and the admin routes refuse a cross-origin write (src/routes/adminRoute)
// file deepcode ignore HttpToHttps: in prod, we have nginx to handle https

async function main(): Promise<void> {
  // set wherever the API runs
  const adminRootPath = String(ADMIN_ROOT_PATH);
  const app = express();
  const server = createServer(app);
  createSocket(server);

  if (IS_PRODUCTION) {
    // in production, we use nginx as a reverse proxy, put true to use X-Forwarded-For to get the real IP
    app.set('trust proxy', true);
  }

  await startServices();

  app.use(`${adminRootPath}-static`, express.static('src/admin/static'));
  if (IS_PRODUCTION) {
    // in production, we use bin/bundleAdmin.ts to bundle the adminjs assets, and serve them from the API
    app.use(`${adminRootPath}-bundle`, express.static('.adminjs'));
  }
  const { adminRouter } = startAdminJS();
  app.use(adminRootPath, adminRouter);

  app.use(
    helmet({
      crossOriginResourcePolicy: {
        policy: 'same-site',
      },
    }),
  );

  app.use(
    cors({
      origin: [FRONT_URL],
    }),
  );

  app.use(express.json());

  app.use('/api', router);

  app.use('/images', express.static(`${RESOURCES_DIR}/images`));
  app.use('/documents', express.static(`${RESOURCES_DIR}/documents`));
  app.use('/', express.static('client-build'));

  // Handle SIGINT and SIGTERM signals (usually sent by the 'kill' command)
  function gracefulShutdown(): void {
    void logInfo({ withStdOut: true }, 'Received kill signal, shutting down gracefully...');
    server.close(() => {
      void logInfo({ withStdOut: true }, 'Closed out remaining connections.');
      process.exit(); // eslint-disable-line n/no-process-exit -- end of the graceful shutdown
    });

    // Force shutdown after 5 seconds
    setTimeout(() => {
      void logError({ withStdOut: true }, 'Could not close connections in time, forcefully shutting down');
      process.exit(1); // eslint-disable-line n/no-process-exit -- forced shutdown
    }, 5000);
  }
  process.on('SIGINT', gracefulShutdown);
  process.on('SIGTERM', gracefulShutdown);

  server.listen(PORT, () => {
    void logInfo({ withStdOut: true }, `Server listening on port ${String(PORT)}`);
  });
}

void main();
