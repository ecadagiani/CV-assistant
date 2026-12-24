import type en from '../en/timeline';

export default {
  '1 cell = 1 month': '1 case = 1 mois',
  'activities in the month': 'activités dans le mois',
  'activity in the month': 'activité dans le mois',
  Captures: 'Captures',
  captures_of_x: '{{event}}, captures',
  'Career, most recent first': 'Parcours, du plus récent au plus ancien',
  enlarge_capture_x: 'Agrandir la capture {{position}} sur {{total}}',
  eventSince: 'en cours, depuis {{date}}',
  'in parallel': 'en\u00A0parallèle',
  'or more': 'ou plus',
  read_more_about_x: 'Lire la suite : {{event}}',
  'read more': 'Lire la suite',
  see_x_captures: 'Voir les {{total}} captures',
  'Share of the work': 'Part du travail',
  studies: 'études',
  'this month': 'ce mois-ci',
} satisfies Record<keyof typeof en, string>;
