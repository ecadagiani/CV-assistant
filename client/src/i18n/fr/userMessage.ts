import type en from '../en/userMessage';

export default {
  cancel_simple_contact: 'Annuler le message à Eden',
  console_welcome_message:
    "Bonjour petit curieux ! Que viens tu fouiner içi ? Si tu as des questions, n'hésite pas à me les poser dans le chat!",
  send_simple_contact: 'Message à Eden',
} satisfies Record<keyof typeof en, string>;
