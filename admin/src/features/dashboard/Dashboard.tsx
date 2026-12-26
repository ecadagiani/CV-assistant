import { useAdminQuery } from 'src/hooks/useAdminQuery';
import { statsSchema } from 'src/services/statsSchema';
import Button from 'src/ui/Button';
import Page from 'src/ui/Page';
import QueryView from 'src/ui/QueryView';

import Stats from './Stats';

/** The home screen: the figures and the charts of the chat. */
function Dashboard() {
  const statsQuery = useAdminQuery('/stats', statsSchema);
  return (
    <Page
      actions={
        statsQuery.data && (
          <Button isLoading={statsQuery.isLoading} onClick={statsQuery.reload}>
            Refresh
          </Button>
        )
      }
      title="Dashboard"
    >
      <QueryView errorTitle="The statistics cannot load" loadingLabel="Loading the statistics" query={statsQuery}>
        {(stats) => <Stats stats={stats} />}
      </QueryView>
    </Page>
  );
}

export default Dashboard;
