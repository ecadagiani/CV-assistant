import type { AdminStats } from '@cv-assistant/contract/admin.ts';

import { getStatsBoxes } from 'src/features/dashboard/statsBoxes';
import { routeHref } from 'src/hooks/useRoute';
import { CardGrid, CardGridItem } from 'src/ui/CardGrid';
import Chart from 'src/ui/Chart';
import Notice from 'src/ui/Notice';
import Panel from 'src/ui/Panel';
import StatCard from 'src/ui/StatCard';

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
