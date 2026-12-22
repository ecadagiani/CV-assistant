import type { ReactNode } from 'react';

import { Component } from 'react';

type ErrorBoundaryProps = {
  children: ReactNode;
  /** Shown in place of the children that failed. It is mounted again at each failed try: no entrance animation. */
  fallback: ReactNode;
  /** The children that failed are tried again when this value changes. */
  resetKey?: unknown;
};

type ErrorBoundaryState = { hasFailed: boolean };

/**
 * Keeps an error thrown while its children render from taking the page down: shows `fallback` in their place.
 * React reports the error, through the reportCaughtError that main.tsx gives it.
 */
class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { hasFailed: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasFailed: true };
  }

  override componentDidUpdate(prevProps: ErrorBoundaryProps, prevState: ErrorBoundaryState): void {
    // when the new value itself made the children fail, prevState has not failed: a second try would fail the same way
    if (this.state.hasFailed && prevState.hasFailed && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasFailed: false });
    }
  }

  override render(): ReactNode {
    return this.state.hasFailed ? this.props.fallback : this.props.children;
  }
}

export default ErrorBoundary;
