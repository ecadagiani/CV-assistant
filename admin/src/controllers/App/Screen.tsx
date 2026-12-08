import type { Route } from 'src/hooks/useRoute';

import Notice from 'src/components/Notice';
import Page from 'src/components/Page';
import ResourceForm from 'src/controllers/ResourceForm';
import ResourceList from 'src/controllers/ResourceList';
import ResourceShow from 'src/controllers/ResourceShow';
import { getDescriptor } from 'src/resources';

/**
 * The screen of a route. Each screen is keyed by what it shows, so its local state starts over on another document.
 */
function Screen({ route }: { route: Route }) {
  if (route.page === 'dashboard') {
    return (
      <Page title="Dashboard">
        <Notice>The dashboard is not built yet: pick a collection in the menu.</Notice>
      </Page>
    );
  }

  const descriptor = getDescriptor(route.resource);
  if (!descriptor) {
    return (
      <Page title={route.resource}>
        <Notice tone="error">This collection has no screen yet.</Notice>
      </Page>
    );
  }

  switch (route.page) {
    case 'edit':
      return <ResourceForm descriptor={descriptor} id={route.id} key={`edit/${route.resource}/${route.id}`} />;
    case 'list':
      return <ResourceList descriptor={descriptor} key={`list/${route.resource}`} query={route.query} />;
    case 'new':
      return <ResourceForm descriptor={descriptor} key={`new/${route.resource}`} />;
    case 'show':
      return <ResourceShow descriptor={descriptor} id={route.id} key={`show/${route.resource}/${route.id}`} />;
  }
}

export default Screen;
