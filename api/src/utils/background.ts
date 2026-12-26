import { logError, logInfo } from './logger.ts';

/** Starts a long task without waiting for it. Its result, or its error, goes to the logs. */
export function runInBackground(label: string, task: () => Promise<unknown>): void {
  logInfo({ withStdOut: true }, `${label}: started`);
  task()
    .then((result) => {
      logInfo({ withStdOut: true }, `${label}: done`, result);
    })
    .catch((error: unknown) => {
      logError({ withStdOut: true }, `${label}: failed`, error);
    });
}
