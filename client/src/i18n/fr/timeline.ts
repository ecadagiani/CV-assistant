import type en from '../en/timeline';

export default {
  '1 cell = 1 month': '1 case = 1 mois',
  captures_of_x: '{{event}}, captures',
  'Career, most recent first': 'Parcours, du plus récent au plus ancien',
  enlarge_capture_x: 'Agrandir la capture {{position}} sur {{total}}',
  event_since: 'en cours, depuis {{date}}',
  'in parallel': 'en\u00A0parallèle',
  read_more_about_x: 'Lire la suite : {{event}}',
  'read more': 'Lire la suite',
  Screenshots: 'Captures',
  see_x_captures: 'Voir les {{total}} captures',
  'Share of the work': 'Part du travail',
  studies: 'études',
  'this month': 'ce mois-ci',
  x_activities_in_month_one: '{{count}} activité dans le mois',
  x_activities_in_month_other: '{{count}} activités dans le mois',
  x_or_more_activities_in_month: '{{count}} activités ou plus dans le mois',
} satisfies Record<keyof typeof en, string>;
