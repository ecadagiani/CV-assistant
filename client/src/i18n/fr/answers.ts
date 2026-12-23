import type en from '../en/answers';

export default {
  AI: 'Réponse d’une IA',
  'AI verified': 'Réponse d’une IA, vérifiée',
  announced_career_one: 'Parcours, {{count}} étape',
  announced_career_other: 'Parcours, {{count}} étapes',
  announced_file: 'Fichier : {{name}}',
  announced_picture: 'Image : {{alt}}',
  announced_skills: 'Compétences',
  Code: 'Code',
  date_at_time: '{{date}} à {{time}}',
  download_x: 'Télécharger {{name}}, {{type}}',
  'Eden does not guarantee this answer':
    'Eden ne garantit pas l’exactitude de cette réponse. Vérifiez ce qui compte pour vous.',
  'Eden has checked this answer': 'Eden a vérifié cette réponse.',
  'Load the picture again': 'Réessayer',
  'No answer': 'Pas de réponse. Vous pouvez reposer votre question.',
  'One moment': 'Un instant.',
  'Play the animation': 'Lire l’animation',
  see_whole_x: '{{alt}}, voir l’image entière',
  'See the whole picture': 'Voir l’image entière',
  speaker_assistant: 'Assistant :',
  speaker_visitor: 'Vous :',
  'Stop the animation': 'Arrêter',
  Table: 'Tableau',
  'This message cannot be displayed': 'Ce message ne peut pas être affiché.',
} satisfies Record<keyof typeof en, string>;
