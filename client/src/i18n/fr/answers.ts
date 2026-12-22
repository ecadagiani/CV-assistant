import type en from '../en/answers';

export default {
  AI: 'IA',
  download: 'télécharger',
  'This message cannot be displayed': 'Ce message ne peut pas être affiché.',
  'This message was produced by an artificial intelligence':
    'Ce message a été généré par une intelligence artificielle. Eden ne peut garantir sa véracité ou sa pertinence. Veuillez utiliser cette information avec précaution.',
  'This message was produced by an artificial intelligence and verified':
    'Ce message a été généré par une intelligence artificielle. Mais Eden a vérifié sa véracité.',
} satisfies Record<keyof typeof en, string>;
