/** The error boundaries whose error is already in the console. */
const reportedBoundaries = new WeakSet();

/** Reports the first error that an error boundary catches: a text being written can fail again at each piece of it. */
export function reportCaughtError(
  error: unknown,
  { componentStack, errorBoundary }: { componentStack?: string | undefined; errorBoundary?: object | undefined },
): void {
  if (errorBoundary) {
    if (reportedBoundaries.has(errorBoundary)) return;
    reportedBoundaries.add(errorBoundary);
  }
  console.error(error, componentStack);
}
