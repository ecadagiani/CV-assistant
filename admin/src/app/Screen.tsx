import type { Route } from 'src/services/route';

import Dashboard from 'src/features/dashboard/Dashboard';
import ResourceEdit from 'src/features/resource/ResourceEdit';
import ResourceList from 'src/features/resource/ResourceList';
import ResourceNew from 'src/features/resource/ResourceNew';
import ResourceShow from 'src/features/resource/ResourceShow';
import { getDescriptor } from 'src/resources';

/** The screen of a route. Its key gives it a new state for another collection or another document. */
function Screen({ route }: { route: Route }) {
  if (route.page === 'dashboard') return <Dashboard />;

  const descriptor = getDescriptor(route.resource);
  switch (route.page) {
    case 'edit':
      return <ResourceEdit descriptor={descriptor} id={route.id} key={route.id} listQuery={route.listQuery} />;
    case 'list':
      return <ResourceList descriptor={descriptor} key={route.resource} query={route.query} />;
    case 'new':
      return <ResourceNew descriptor={descriptor} key={route.resource} />;
    case 'show':
      return <ResourceShow descriptor={descriptor} id={route.id} key={route.id} listQuery={route.listQuery} />;
  }
}

export default Screen;
