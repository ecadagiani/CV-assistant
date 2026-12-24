import dotenv from 'dotenv';
import { createServer } from 'http';

import createSocket from './src/chat/index.ts';
import { PORT } from './src/config/index.ts';
import createApp from './src/startup/app/index.ts';
import { startServices } from './src/startup/index.ts';
import { logError, logInfo } from './src/utils/logger/index.ts';

dotenv.config({ quiet: true });

// file deepcode ignore HttpToHttps: in prod, we have nginx to handle https

async function main(): Promise<void> {
  const server = createServer(createApp());
  createSocket(server);

  await startServices();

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
