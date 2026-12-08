import { Box } from '@adminjs/design-system';
import { ApiClient, ViewHelpers } from 'adminjs';
import React, { useEffect, useState } from 'react';

import type { DashboardStats } from './statsBoxes.ts';

import ChartCard from './ChartCard.tsx';
import ChartCardMultipleLine from './ChartCardMultipleLine.tsx';
import Header from './Header.tsx';
import { emptyStats, getStatsBoxs } from './statsBoxes.ts';

export function Dashboard() {
  const [stats, setStats] = useState(emptyStats);
  const h = new ViewHelpers();

  useEffect(() => {
    // An answer that arrives after the dashboard is left is ignored
    let ignore = false;
    const api = new ApiClient();
    api
      .getDashboard<DashboardStats | null>()
      .then((response) => {
        // The handler answers null when the stats query fails: the empty stats stay
        if (!ignore && response.data) setStats(response.data);
      })
      .catch(() => undefined);
    return () => {
      ignore = true;
    };
  }, []);

  const statsBoxs = getStatsBoxs(stats);

  return (
    <Box>
      <Header />
      <Box
        flex
        flexDirection="row"
        flexWrap="wrap"
        mb="xl"
        mt={['xl', 'xl', '-100px']}
        mx={[0, 0, 0, 'auto']}
        position="relative"
        px={['default', 'lg', 'xxl', '0']}
        width={[1, 1, 1, 1024]}
      >
        {statsBoxs.map(({ getLink, ...card }) => (
          <ChartCard {...card} key={card.title} link={getLink ? getLink(h) : undefined} />
        ))}
        <ChartCardMultipleLine
          cumulative
          data={stats.originPerDayEvolution.map((o) => ({
            date: o.date,
            ids: o.origins,
          }))}
          title="Origine des conversations (cumulés) des 3 derniers mois"
        />
        <ChartCardMultipleLine
          cumulative
          data={stats.nbQuestionIdPerDayEvolution}
          title="Nombre de questionId (cumulés) par jour des 3 derniers mois"
        />
        <ChartCardMultipleLine
          cumulative
          data={stats.nbResponseIdPerDayEvolution}
          title="Nombre de responseId (cumulés) par jour des 3 derniers mois"
        />
      </Box>
    </Box>
  );
}

export default Dashboard;
