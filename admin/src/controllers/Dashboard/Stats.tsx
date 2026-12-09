import type { AdminStats } from '@cv-assistant/contract/admin.ts';

import { CardGrid, CardGridItem } from 'src/components/CardGrid';
import Chart from 'src/components/Chart';
import Notice from 'src/components/Notice';
import Panel from 'src/components/Panel';
import StatCard from 'src/components/StatCard';
import { routeHref } from 'src/hooks/useRoute';
import { getStatsBoxes } from 'src/utils/statsBoxes';

/**
 * The figures, then the charts, of GET /api/admin/stats.
 */
function Stats({ stats }: { stats: AdminStats }) {
  const { charts, numbers } = getStatsBoxes(stats);
  return (
    <>
      {stats.nbConversations === 0 && (
        <Notice title="No conversation yet">The charts fill in as visitors chat with the assistant.</Notice>
      )}
      <CardGrid>
        {numbers.map(({ resource, span, title, value }) => (
          <CardGridItem key={title} span={span}>
            <StatCard
              href={resource && routeHref({ page: 'list', query: new URLSearchParams(), resource })}
              title={title}
              value={value}
            />
          </CardGridItem>
        ))}
        {charts.map(({ caption, chart, title }) => (
          <CardGridItem key={title} span={chart.type === 'pie' ? 'half' : 'full'}>
            <Panel title={title}>
              <Chart caption={caption} chart={chart} empty="No data for this period yet." label={title} />
            </Panel>
          </CardGridItem>
        ))}
      </CardGrid>
    </>
  );
}

export default Stats;
