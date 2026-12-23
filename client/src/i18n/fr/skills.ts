import type en from '../en/skills';

export default {
  '5 cells = mastery': '5 cases : maîtrise',
  card_x_of_x: 'Carte {{position}} sur {{total}} : {{title}}',
  next_card_x: 'Carte suivante : {{title}}',
  'Pick a skill': 'Choisissez une compétence.',
  previous_card_x: 'Carte précédente : {{title}}',
  'set of cards': 'jeu de cartes',
  skill_back_x: 'Au dos : {{name}}',
  skill_x_score: '{{name}}, {{score}} sur 5',
  Skills: 'Compétences',
} satisfies Record<keyof typeof en, string>;
