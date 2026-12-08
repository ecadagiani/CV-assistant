import type { ViewHelpers } from 'adminjs';

import type { ChartCardContent } from './ChartCard.tsx';
import type { DayIds } from './ChartCardMultipleLine.tsx';

/** A day of a series: a day without activity, added by the aggregation, has only its date. */
interface DayCount {
  count?: number | undefined;
  date: string;
}

/** The figures and daily series of the dashboard, as the handler of the dashboard answers them. */
export interface DashboardStats {
  averageConversationLength: number;
  averageConversationLengthPerDayEvolution: { average?: null | number | undefined; date: string }[];
  ipCountryRepartition: { count: number; country: string }[];
  messageProcessDurationPerDayEvolution?: {
    date: string;
    processDurationAvg?: number | undefined;
    processDurationMax?: number | undefined;
    processDurationMin?: number | undefined;
    /** [firstQuartile, median, thirdQuartile] */
    processDurationPercentile?: number[] | undefined;
  }[];
  nbConversations: number;
  nbFallbackNErrorPerDayEvolution: { date: string; isError: number; isFallback: number; isLlmTimeout: number }[];
  nbLiveConversationPerDayEvolutionLastMonth: DayCount[];
  nbLiveConversationPerDayEvolutionLastYear: DayCount[];
  nbLlmLargeGenerationRemaining?: number | undefined;
  nbLlmResponsePerDayEvolution?: {
    date: string;
    isCached: number;
    isLargeGenerated: number;
    isSlimGenerated: number;
  }[];
  nbLlmSlimGenerationRemaining?: number | undefined;
  nbMessages: number;
  nbNewUserPerDayEvolution: DayCount[];
  nbQuestionIdPerDayEvolution: DayIds[];
  nbResponseIdPerDayEvolution: DayIds[];
  nbUserAskContactPerDayEvolution: DayCount[];
  nbUsers: number;
  originPerDayEvolution: { date: string; origins?: Record<string, number> }[];
  originRepartition: { count: number; origin: string }[];
  pricePerDayEvolution?: {
    date: string;
    embeddingTokens?: number | undefined;
    largeCompletionTokens?: number | undefined;
    nbIntentRequest?: number | undefined;
    price?: null | number | undefined;
    slimCompletionTokens?: number | undefined;
  }[];
}

/** A card of the dashboard: a ChartCard whose link is built once the URL helpers exist. */
export type StatsBox = { getLink?: (h: ViewHelpers) => string } & ChartCardContent;

/** Replaces the given keys of each row by their running total over the rows. */
function getCumulativeStatsList<Key extends string, Row extends Partial<Record<Key, null | number | undefined>>>(
  stats: Row[],
  cumulativeKeys: Key[],
): (Record<Key, number> & Row)[] {
  // Object.fromEntries loses the keys: every cumulative key starts at 0
  const cumulativeData = Object.fromEntries(cumulativeKeys.map((key) => [key, 0])) as Record<Key, number>;

  return stats.map((statObject) => {
    cumulativeKeys.forEach((key) => {
      cumulativeData[key] += statObject[key] ?? 0;
    });
    // Copy all properties from the original stat object, with the cumulative value for the specified keys
    return { ...statObject, ...cumulativeData };
  });
}

export const emptyStats: DashboardStats = {
  averageConversationLength: 0,
  averageConversationLengthPerDayEvolution: [],
  ipCountryRepartition: [],
  nbConversations: 0,
  nbFallbackNErrorPerDayEvolution: [],
  nbLiveConversationPerDayEvolutionLastMonth: [],
  nbLiveConversationPerDayEvolutionLastYear: [],
  nbMessages: 0,
  nbNewUserPerDayEvolution: [],
  nbQuestionIdPerDayEvolution: [],
  nbResponseIdPerDayEvolution: [],
  nbUserAskContactPerDayEvolution: [],
  nbUsers: 0,
  originPerDayEvolution: [],
  originRepartition: [],
};

export const getStatsBoxs = (stats: DashboardStats): StatsBox[] => [
  {
    boxWidth: [1, 1 / 2, 1 / 3, 1 / 4],
    data: stats.nbUsers,
    getLink: (h: ViewHelpers) => h.resourceUrl({ resourceId: 'User' }),
    title: "Nombre d'utilisateurs",
    type: 'number',
  },
  {
    boxWidth: [1, 1 / 2, 1 / 3, 1 / 4],
    data: stats.nbConversations,
    getLink: (h: ViewHelpers) => h.resourceUrl({ resourceId: 'Conversation' }),
    title: 'Nombre de conversations',
    type: 'number',
  },
  {
    boxWidth: [1, 1 / 2, 1 / 3, 1 / 4],
    data: stats.nbMessages,
    getLink: (h: ViewHelpers) => h.resourceUrl({ resourceId: 'Message' }),
    title: 'Nombre de messages',
    type: 'number',
  },
  {
    boxWidth: [1, 1 / 2, 1 / 3, 1 / 4],
    data: (stats.averageConversationLength || 0).toFixed(1),
    title: 'Nombre moyen de messages par conversation',
    type: 'number',
  },
  {
    boxWidth: [1, 1 / 2],
    data: (stats.nbLlmLargeGenerationRemaining ?? 0).toFixed(0),
    title: 'Nombre de generation LLM Large restantes',
    type: 'number',
  },
  {
    boxWidth: [1, 1 / 2],
    data: (stats.nbLlmSlimGenerationRemaining ?? 0).toFixed(0),
    title: 'Nombre de generation LLM Slim restantes',
    type: 'number',
  },
  {
    boxWidth: [1],
    chartType: 'LineChart',
    data: [
      ['Date', 'Nombre de fallbacks (sans llm)', 'Nombre de timeout (llm)', "Nombre d'erreurs"],
      ...stats.nbFallbackNErrorPerDayEvolution.map((o) => [o.date, o.isFallback, o.isLlmTimeout, o.isError]),
    ],
    options: {
      legend: { position: 'bottom' },
    },
    title: 'Timeout, Fallbacks et Erreurs du dernier mois',
    type: 'chart',
  },
  {
    boxWidth: [1],
    chartType: 'LineChart',
    data: [
      [
        'Date',
        'Mediane',
        { id: 'max', role: 'interval', type: 'number' },
        { id: 'min', role: 'interval', type: 'number' },
        { id: 'firstQuartile', role: 'interval', type: 'number' },
        { id: 'median', role: 'interval', type: 'number' },
        { id: 'thirdQuartile', role: 'interval', type: 'number' },
        { id: 'tooltip', role: 'tooltip', type: 'string' },
      ],
      ...(stats.messageProcessDurationPerDayEvolution ?? []).map((o) => [
        o.date,
        // [firstQuartile, median, thirdQuartile]
        o.processDurationPercentile?.[1],
        o.processDurationMax,
        o.processDurationMin,
        o.processDurationPercentile?.[0],
        o.processDurationPercentile?.[1],
        o.processDurationPercentile?.[2],
        `${o.date}\n` +
          `Max: ${String(o.processDurationMax)}ms\n` +
          `3eme quartile: ${String(o.processDurationPercentile?.[2])}ms\n` +
          `Mediane: ${String(o.processDurationPercentile?.[1])}ms\n` +
          `1er quartile: ${String(o.processDurationPercentile?.[0])}ms\n` +
          `Min: ${String(o.processDurationMin)}ms\n` +
          `Average: ${String(o.processDurationAvg)}ms`,
      ]),
    ],
    options: {
      interval: {
        max: {
          style: 'bars',
        },
        min: {
          style: 'bars',
        },
      },
      intervals: {
        barWidth: 1,
        boxWidth: 1,
        lineWidth: 2,
        style: 'boxes',
      },
      legend: { position: 'bottom' },
      vAxis: {
        scaleType: 'log',
        viewWindow: { min: 0 },
      },
    },
    title: "Temps de calcul d'un message pour le dernier mois",
    type: 'chart',
  },
  {
    boxWidth: [1],
    chartType: 'LineChart',
    data: [
      [
        'Date',
        'embeddingTokens',
        'largeCompletionTokens',
        'slimCompletionTokens',
        'nbIntentRequest',
        'price ($)',
        { id: 'tooltip', role: 'tooltip', type: 'string' },
      ],
      ...getCumulativeStatsList(stats.pricePerDayEvolution ?? [], [
        'embeddingTokens',
        'largeCompletionTokens',
        'slimCompletionTokens',
        'nbIntentRequest',
        'price',
      ]).map((o) => [
        o.date,
        o.embeddingTokens,
        o.largeCompletionTokens,
        o.slimCompletionTokens,
        o.nbIntentRequest,
        o.price,
        `${o.date}\n` +
          `Embedding: ${String(o.embeddingTokens)}\n` +
          `Large completion: ${String(o.largeCompletionTokens)}\n` +
          `Slim completion: ${String(o.slimCompletionTokens)}\n` +
          `Intent request: ${String(o.nbIntentRequest)}\n` +
          `Price: $${String(o.price)}`,
      ]),
    ],
    options: {
      curveType: 'function',
      legend: { position: 'bottom' },
      series: {
        0: { targetAxisIndex: 0 },
        1: { targetAxisIndex: 0 },
        2: { targetAxisIndex: 0 },
        3: { targetAxisIndex: 0 },
        4: { targetAxisIndex: 1 },
      },
      vAxes: {
        0: { title: 'Tokens / Requests' },
        1: { format: 'currency', title: 'Price ($)' },
      },
      vAxis: {
        0: { scaleType: 'log', viewWindow: { min: 0 } },
        1: { viewWindow: { min: 0 } },
      },
    },
    title: 'Nombre de tokens (cumulés) du dernier mois',
    type: 'chart',
  },
  {
    boxWidth: [1],
    chartType: 'LineChart',
    data: [
      ['Date', 'Nombre de nouveaux utilisateurs'],
      ...getCumulativeStatsList(stats.nbNewUserPerDayEvolution, ['count']).map((o) => [o.date, o.count]),
    ],
    options: {
      curveType: 'function',
      legend: { position: 'bottom' },
    },
    title: "Nombre de nouveaux utilisateurs (cumulés) de l'année",
    type: 'chart',
  },
  {
    chartType: 'PieChart',
    data: [['Country', 'Nombre de conversations'], ...stats.ipCountryRepartition.map((o) => [o.country, o.count])],
    options: {
      is3D: false,
      pieHole: 0.4,
    },
    title: 'Pays de provenance des conversations',
    type: 'chart',
  },
  {
    chartType: 'PieChart',
    data: [['Origine', 'Nombre de conversations'], ...stats.originRepartition.map((o) => [o.origin, o.count])],
    options: {
      is3D: false,
      pieHole: 0.4,
    },
    title: 'Origine des conversations',
    type: 'chart',
  },
  {
    boxWidth: [1],
    chartType: 'LineChart',
    data: [
      ['Date', 'Conversations avec au moins un message ce jour'],
      ...stats.nbLiveConversationPerDayEvolutionLastMonth.map((o) => [o.date, o.count]),
    ],
    options: {
      legend: { position: 'bottom' },
    },
    title: 'Activité du dernier mois',
    type: 'chart',
  },
  {
    boxWidth: [1],
    chartType: 'LineChart',
    data: [
      ['Date', 'Conversations avec au moins un message ce jour'],
      ...getCumulativeStatsList(stats.nbLiveConversationPerDayEvolutionLastYear, ['count']).map((o) => [
        o.date,
        o.count,
      ]),
    ],
    options: {
      curveType: 'function',
      legend: { position: 'bottom' },
    },
    title: 'Activité (cumulé) de la dernière année',
    type: 'chart',
  },
  {
    boxWidth: [1],
    chartType: 'LineChart',
    data: [
      ['Date', 'Large', 'Slim', 'Cache'],
      ...(stats.nbLlmResponsePerDayEvolution ?? []).map((o) => [
        o.date,
        o.isLargeGenerated,
        o.isSlimGenerated,
        o.isCached,
      ]),
    ],
    options: {
      legend: { position: 'bottom' },
    },
    title: 'Nombre de réponses LLM des 3 derniers mois',
    type: 'chart',
  },
  {
    boxWidth: [1],
    chartType: 'LineChart',
    data: [
      ['Date', 'moyenne du nombre de messages'],
      ...stats.averageConversationLengthPerDayEvolution.reduce<{ list: [string, number][]; previousAverage: number }>(
        ({ list, previousAverage }, { average, date }) => {
          // when average is null, we keep the previous average
          if (average) {
            return {
              list: [...list, [date, average]],
              previousAverage: average,
            };
          }
          return {
            list: [...list, [date, previousAverage]],
            previousAverage,
          };
        },
        { list: [], previousAverage: 0 },
      ).list,
    ],
    options: {
      curveType: 'function',
      legend: { position: 'bottom' },
    },
    title: "Longueur moyenne des conversations de l'année",
    type: 'chart',
  },
  {
    boxWidth: [1],
    chartType: 'LineChart',
    data: [
      ['Date', 'Nombre de demandes de contact'],
      ...getCumulativeStatsList(stats.nbUserAskContactPerDayEvolution, ['count']).map((o) => [o.date, o.count]),
    ],
    options: {
      curveType: 'function',
      legend: { position: 'bottom' },
    },
    title: 'Utilisateurs ayant demandé un contact (cumulés) des 3 derniers mois',
    type: 'chart',
  },
];
