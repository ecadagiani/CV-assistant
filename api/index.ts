import { createServer } from 'node:http';

import { attachChat } from './src/chat/index.ts';
import { PORT } from './src/config.ts';
import { createApp } from './src/startup/app.ts';
import { startServices } from './src/startup/index.ts';
import { logError, logInfo } from './src/utils/logger.ts';

// file deepcode ignore HttpToHttps: in production, nginx serves the site over HTTPS
const server = createServer(createApp());
attachChat(server);

await startServices();

process.on('SIGINT', shutDown);
process.on('SIGTERM', shutDown);
server.listen(PORT, () => {
  logInfo({ withStdOut: true }, `Server listening on port ${String(PORT)}`);
});

/** Stops once the connections of the visitors are closed, or after 5 seconds. */
function shutDown(): void {
  logInfo({ withStdOut: true }, 'Received kill signal, shutting down gracefully...');
  server.close(() => {
    logInfo({ withStdOut: true }, 'Closed out remaining connections.');
    process.exit(); // eslint-disable-line n/no-process-exit -- the connections to the databases keep the process alive
  });
  setTimeout(() => {
    logError({ withStdOut: true }, 'Could not close connections in time, forcefully shutting down');
    process.exit(1); // eslint-disable-line n/no-process-exit -- the visitors who stay connected do too
  }, 5000);
}
