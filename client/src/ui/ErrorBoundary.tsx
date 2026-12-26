import type { ReactNode } from 'react';

import { Component } from 'react';

type ErrorBoundaryProps = {
  children: ReactNode;
  /** Shown in place of the children that failed. Give it no entrance animation: each failed attempt mounts it again. */
  fallback: ReactNode;
  /** A new value tries the failed children again. */
  resetKey?: unknown;
};

type ErrorBoundaryState = { hasFailed: boolean };

/** Shows a fallback in place of children that fail to render. React reports their error (see main.tsx). */
class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { hasFailed: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasFailed: true };
  }

  override componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (this.state.hasFailed && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasFailed: false });
    }
  }

  override render(): ReactNode {
    return this.state.hasFailed ? this.props.fallback : this.props.children;
  }
}

export default ErrorBoundary;
