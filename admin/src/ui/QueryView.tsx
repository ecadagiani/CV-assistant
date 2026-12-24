import type { ReactNode } from 'react';

import type { AdminQuery } from 'src/hooks/useAdminQuery';

import LoadError from './LoadError';
import Loading from './Loading';

type QueryViewProps<Data> = {
  children: (data: Data) => ReactNode;
  errorTitle: string;
  loadingLabel?: string;
  query: AdminQuery<Data>;
};

/** What a query gives: its data, which stay while it reloads, or a spinner, or its error. */
function QueryView<Data>({ children, errorTitle, loadingLabel, query }: QueryViewProps<Data>) {
  const { data, error, isLoading, reload } = query;
  if (data !== undefined) return children(data);
  if (error && !isLoading) return <LoadError message={error.message} onRetry={reload} title={errorTitle} />;
  return <Loading label={loadingLabel} />;
}

export default QueryView;
