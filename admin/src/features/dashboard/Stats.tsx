import type { AdminStats } from '@cv-assistant/contract/admin.ts';

import { listRoute, routeHref } from 'src/services/route';
import CardGrid from 'src/ui/CardGrid';
import CardGridItem from 'src/ui/CardGridItem';
import Chart from 'src/ui/Chart';
import Notice from 'src/ui/Notice';
import Panel from 'src/ui/Panel';
import StatCard from 'src/ui/StatCard';

import { getCharts } from './charts';
import { getFigures } from './figures';

/** The figures, then the charts. */
function Stats({ stats }: { stats: AdminStats }) {
  return (
    <>
      {stats.nbConversations === 0 && (
        <Notice title="No conversation yet">The charts fill in as visitors chat with the assistant.</Notice>
      )}
      <CardGrid>
        {getFigures(stats).map(({ resource, span, title, value }) => (
          <CardGridItem key={title} span={span}>
            <StatCard href={resource && routeHref(listRoute(resource))} title={title} value={value} />
          </CardGridItem>
        ))}
        {getCharts(stats).map((chart) => (
          <CardGridItem key={chart.title} span={chart.type === 'pie' ? 'half' : 'full'}>
            <Panel title={chart.title}>
              <Chart chart={chart} empty="No data for this period yet." />
            </Panel>
          </CardGridItem>
        ))}
      </CardGrid>
    </>
  );
}

export default Stats;
