import type en from '../en/common';

export default {
  '(new tab)': '(nouvel onglet)',
  Close: 'Fermer',
  console_welcome:
    'Bonjour petit curieux ! Que viens-tu fouiner ici ? Si tu as des questions, n’hésite pas à me les poser dans le chat !',
  Conversation: 'Conversation',
  enlarge_x: '{{alt}}, agrandir',
  Language: 'Langue',
  'Next picture': 'Image suivante',
  'Previous picture': 'Image précédente',
  'Reload the page': 'Recharger la page',
  Send: 'Envoyer',
  Skills: 'Compétences',
  'The page encountered an error': 'La page a rencontré une erreur.',
  'The picture could not be loaded': 'L’image n’a pas pu être chargée.',
  'Try again': 'Réessayer',
} satisfies Record<keyof typeof en, string>;
