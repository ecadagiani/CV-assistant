import Button from 'src/components/Button';
import Loading from 'src/components/Loading';
import Notice from 'src/components/Notice';
import Page from 'src/components/Page';
import useAdminQuery from 'src/hooks/useAdminQuery';
import { statsSchema } from 'src/services/schemas';

import Stats from './Stats.tsx';

/**
 * The home screen: the figures and charts of the conversations, the messages and the LLM.
 */
function Dashboard() {
  const stats = useAdminQuery('/stats', statsSchema);

  const content = () => {
    if (stats.data) return <Stats stats={stats.data} />;
    if (!stats.error) return <Loading label="Loading the statistics" />;
    return (
      <Notice
        actions={<Button onClick={stats.reload}>Try again</Button>}
        title="The statistics cannot load"
        tone="error"
      >
        {stats.error.message}
      </Notice>
    );
  };

  return (
    <Page
      actions={
        stats.data && (
          <Button isLoading={stats.isLoading} onClick={stats.reload}>
            Refresh
          </Button>
        )
      }
      title="Dashboard"
    >
      {content()}
    </Page>
  );
}

export default Dashboard;
