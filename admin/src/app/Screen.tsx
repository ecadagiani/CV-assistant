import type { Route } from 'src/hooks/useRoute';

import Dashboard from 'src/features/dashboard/Dashboard';
import ResourceForm from 'src/features/resource/ResourceForm';
import ResourceList from 'src/features/resource/ResourceList';
import ResourceShow from 'src/features/resource/ResourceShow';
import { getDescriptor } from 'src/resources';

/**
 * The screen of a route. Each screen is keyed by what it shows, so its local state starts over on another document.
 */
function Screen({ route }: { route: Route }) {
  if (route.page === 'dashboard') return <Dashboard />;

  const descriptor = getDescriptor(route.resource);

  switch (route.page) {
    case 'edit':
      return (
        <ResourceForm
          descriptor={descriptor}
          id={route.id}
          key={`edit/${route.resource}/${route.id}`}
          listQuery={route.listQuery}
        />
      );
    case 'list':
      return <ResourceList descriptor={descriptor} key={`list/${route.resource}`} query={route.query} />;
    case 'new':
      return <ResourceForm descriptor={descriptor} key={`new/${route.resource}`} />;
    case 'show':
      return (
        <ResourceShow
          descriptor={descriptor}
          id={route.id}
          key={`show/${route.resource}/${route.id}`}
          listQuery={route.listQuery}
        />
      );
  }
}

export default Screen;
