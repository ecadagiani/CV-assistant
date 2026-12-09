import type { ReactNode } from 'react';

import { Component } from 'react';

type ErrorBoundaryProps = {
  children: ReactNode;
  /** Shown in place of the children once one of them has thrown while rendering. */
  fallback: ReactNode;
};

/** A class, because React gives the error of a child only to a class component (`getDerivedStateFromError`). */
class ErrorBoundary extends Component<ErrorBoundaryProps, { didCatch: boolean }> {
  static getDerivedStateFromError() {
    return { didCatch: true };
  }

  override state = { didCatch: false };

  override render() {
    return this.state.didCatch ? this.props.fallback : this.props.children;
  }
}

export default ErrorBoundary;
