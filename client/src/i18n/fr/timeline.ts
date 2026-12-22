import type en from '../en/timeline';

export default {
  eventDuration_MonthOne: 'Un mois',
  eventDuration_MonthPlural: '{{months}} mois',
  eventDuration_YearOne: 'Un an',
  eventDuration_YearOneMonthOne: 'Un an et un mois',
  eventDuration_YearOneMonthPlural: 'Un an et {{months}} mois',
  eventDuration_YearPlural: '{{years}} ans',
  eventDuration_YearPluralMonthOne: '{{years}} ans et un mois',
  eventDuration_YearPluralMonthPlural: '{{years}} ans et {{months}} mois',
  eventFrom: 'À partir de {{date}}',
  eventSince: 'Depuis {{date}}',
  read_more_about_x_which_open_a_modal: 'En savoir plus sur {{event}}, qui ouvre une fenêtre',
  'read more': 'en savoir plus',
} satisfies Record<keyof typeof en, string>;
