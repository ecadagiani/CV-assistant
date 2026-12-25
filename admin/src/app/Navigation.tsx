import type { AdminCollectionName } from '@cv-assistant/contract/admin.ts';
import type { Route } from 'src/services/route';

import { getDescriptor } from 'src/collections';
import { listRoute, routeHref } from 'src/services/route';
import NavGroup from 'src/ui/Shell/NavGroup';
import NavItem from 'src/ui/Shell/NavItem';

const GROUPS: { collections: AdminCollectionName[]; label: string }[] = [
  { collections: ['users', 'conversations', 'messages'], label: 'Data' },
  { collections: ['semantic-caches', 'llm-limiters', 'knowledges'], label: 'LLM' },
  { collections: ['bans', 'settings'], label: 'Configuration' },
];

/** The menu: the dashboard, then the collections by group. */
function Navigation({ route }: { route: Route }) {
  const currentCollection = route.page === 'dashboard' ? undefined : route.collection;
  return (
    <>
      <NavItem href={routeHref({ page: 'dashboard' })} isCurrent={route.page === 'dashboard'} label="Dashboard" />
      {GROUPS.map(({ collections, label }) => (
        <NavGroup key={label} label={label}>
          {collections.map((collection) => (
            <NavItem
              href={routeHref(listRoute(collection))}
              isCurrent={collection === currentCollection}
              key={collection}
              label={getDescriptor(collection).label}
            />
          ))}
        </NavGroup>
      ))}
    </>
  );
}

export default Navigation;
