import type { AdminResourceName } from '@cv-assistant/contract/admin.ts';
import type { Route } from 'src/services/route';

import { getDescriptor } from 'src/resources';
import { listRoute, routeHref } from 'src/services/route';
import NavGroup from 'src/ui/Shell/NavGroup';
import NavItem from 'src/ui/Shell/NavItem';

const GROUPS: { label: string; resources: AdminResourceName[] }[] = [
  { label: 'Data', resources: ['users', 'conversations', 'messages'] },
  { label: 'LLM', resources: ['semantic-caches', 'llm-limiters', 'knowledges'] },
  { label: 'Configuration', resources: ['bans', 'settings'] },
];

/** The menu: the dashboard, then the collections by group. */
function Navigation({ route }: { route: Route }) {
  const currentResource = route.page === 'dashboard' ? undefined : route.resource;
  return (
    <>
      <NavItem href={routeHref({ page: 'dashboard' })} isCurrent={route.page === 'dashboard'} label="Dashboard" />
      {GROUPS.map(({ label, resources }) => (
        <NavGroup key={label} label={label}>
          {resources.map((resource) => (
            <NavItem
              href={routeHref(listRoute(resource))}
              isCurrent={resource === currentResource}
              key={resource}
              label={getDescriptor(resource).label}
            />
          ))}
        </NavGroup>
      ))}
    </>
  );
}

export default Navigation;
