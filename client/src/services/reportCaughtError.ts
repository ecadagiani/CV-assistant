/** The error boundaries whose error is already in the console. */
const reportedBoundaries = new WeakSet();

/** Reports only the first error of each error boundary: a streamed text can fail again at every chunk. */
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
