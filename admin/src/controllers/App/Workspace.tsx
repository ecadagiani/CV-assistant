import { useState } from 'react';

import Button from 'src/components/Button';
import Loading from 'src/components/Loading';
import Notice from 'src/components/Notice';
import { Shell, ShellNavGroup, ShellNavItem } from 'src/components/Shell';
import useAdminQuery from 'src/hooks/useAdminQuery';
import { MetaContext } from 'src/hooks/useMeta';
import useRoute, { routeHref } from 'src/hooks/useRoute';
import { listDescriptors, RESOURCE_GROUPS } from 'src/resources';
import { AdminApiError, adminFetch } from 'src/services/api';
import { metaSchema, noContentSchema } from 'src/services/schemas';
import { setSessionStatus } from 'src/services/session';

import Screen from './Screen.tsx';

/**
 * The signed-in admin: the menu built from the resource registry, and the screen of the current route once
 * GET /api/admin/meta has answered.
 */
function Workspace() {
  const route = useRoute();
  const meta = useAdminQuery('/meta', metaSchema);
  const [logoutError, setLogoutError] = useState<string | undefined>();
  const descriptors = listDescriptors();

  const logout = async () => {
    setLogoutError(undefined);
    try {
      await adminFetch('/session', noContentSchema, { method: 'DELETE' });
      setSessionStatus('signedOut');
    } catch (error) {
      // a session that had already expired answers 401: it is signed out all the same
      if (error instanceof AdminApiError && error.status === 401) setSessionStatus('signedOut');
      else setLogoutError(error instanceof Error ? error.message : String(error));
    }
  };

  const navigation = (
    <>
      <ShellNavItem active={route.page === 'dashboard'} href={routeHref({ page: 'dashboard' })} label="Dashboard" />
      {RESOURCE_GROUPS.map(({ group, label }) => {
        const items = descriptors.filter((descriptor) => descriptor.group === group);
        if (items.length === 0) return null;
        return (
          <ShellNavGroup key={group} label={label}>
            {items.map((descriptor) => (
              <ShellNavItem
                active={route.page !== 'dashboard' && route.resource === descriptor.name}
                href={routeHref({ page: 'list', query: new URLSearchParams(), resource: descriptor.name })}
                key={descriptor.name}
                label={descriptor.label}
              />
            ))}
          </ShellNavGroup>
        );
      })}
    </>
  );

  const content = () => {
    if (meta.data) {
      return (
        <MetaContext value={meta.data}>
          <Screen route={route} />
        </MetaContext>
      );
    }
    if (!meta.error) return <Loading />;
    return (
      <Notice actions={<Button onClick={meta.reload}>Try again</Button>} title="The admin cannot load" tone="error">
        {meta.error.message}
      </Notice>
    );
  };

  return (
    <Shell
      footer={
        <>
          {logoutError && (
            <Notice
              onClose={() => {
                setLogoutError(undefined);
              }}
              tone="error"
            >
              {logoutError}
            </Notice>
          )}
          <Button onClick={() => void logout()} variant="subtle">
            Sign out
          </Button>
        </>
      }
      navigation={navigation}
      title="CV assistant admin"
    >
      {content()}
    </Shell>
  );
}

export default Workspace;
