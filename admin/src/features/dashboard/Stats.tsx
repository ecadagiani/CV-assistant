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

function Stats({ stats }: { stats: AdminStats }) {
  return (
    <>
      {stats.conversationCount === 0 && (
        <Notice title="No conversation yet">The charts fill in as visitors chat with the assistant.</Notice>
      )}
      <CardGrid>
        {getFigures(stats).map(({ collection, span, title, value }) => (
          <CardGridItem key={title} span={span}>
            <StatCard href={collection && routeHref(listRoute(collection))} title={title} value={value} />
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
