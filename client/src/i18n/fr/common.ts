import type en from '../en/common';

export default {
  '(new tab)': '(nouvel onglet)',
  Close: 'Fermer',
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
} satisfies Record<keyof typeof en, string>;
