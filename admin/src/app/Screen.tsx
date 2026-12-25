import type { Route } from 'src/services/route';

import { getDescriptor } from 'src/collections';
import DocumentEdit from 'src/features/collection/DocumentEdit';
import DocumentList from 'src/features/collection/DocumentList';
import DocumentNew from 'src/features/collection/DocumentNew';
import DocumentPage from 'src/features/collection/DocumentPage';
import Dashboard from 'src/features/dashboard/Dashboard';

/** The screen of a route. Its key gives it a new state for another collection or another document. */
function Screen({ route }: { route: Route }) {
  if (route.page === 'dashboard') return <Dashboard />;

  const descriptor = getDescriptor(route.collection);
  switch (route.page) {
    case 'edit':
      return <DocumentEdit descriptor={descriptor} id={route.id} key={route.id} listQuery={route.listQuery} />;
    case 'list':
      return <DocumentList descriptor={descriptor} key={route.collection} query={route.query} />;
    case 'new':
      return <DocumentNew descriptor={descriptor} key={route.collection} />;
    case 'show':
      return <DocumentPage descriptor={descriptor} id={route.id} key={route.id} listQuery={route.listQuery} />;
  }
}

export default Screen;
