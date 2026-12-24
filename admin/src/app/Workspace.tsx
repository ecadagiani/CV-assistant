import { useAdminQuery } from 'src/hooks/useAdminQuery';
import { MetaContext } from 'src/hooks/useMeta';
import { useRoute } from 'src/hooks/useRoute';
import { metaSchema } from 'src/services/schemas';
import QueryView from 'src/ui/QueryView';
import Shell from 'src/ui/Shell';

import Navigation from './Navigation';
import Screen from './Screen';
import SignOut from './SignOut';

/** The admin of a signed-in user: the menu, and the screen of the current route. */
function Workspace() {
  const route = useRoute();
  const meta = useAdminQuery('/meta', metaSchema);

  return (
    <Shell footer={<SignOut />} navigation={<Navigation route={route} />} title="CV assistant admin">
      <QueryView errorTitle="The admin cannot load" query={meta}>
        {(data) => (
          <MetaContext value={data}>
            <Screen route={route} />
          </MetaContext>
        )}
      </QueryView>
    </Shell>
  );
}

export default Workspace;
