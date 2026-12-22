/** The error boundaries whose error is already in the console. */
const reportedBoundaries = new WeakSet();

/**
 * Reports an error that an error boundary caught, in place of the default of React: only the first one of each
 * boundary, since the text of a streamed message can fail again at each chunk.
 */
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
