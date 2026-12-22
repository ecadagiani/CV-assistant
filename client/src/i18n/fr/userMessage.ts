import type en from '../en/userMessage';

export default {
  cancel_simple_contact: "*Annule l'envoi du mail*",
  console_welcome_message:
    "Bonjour petit curieux ! Que viens tu fouiner içi ? Si tu as des questions, n'hésite pas à me les poser dans le chat!",
  send_simple_contact:
    "*Envoi d'un mail*\n> **Mail**:\n> {{email}}\n> **Nom**:\n> {{name}}\n> **Message**:\n> {{body, blockquote}}",
} satisfies Record<keyof typeof en, string>;
