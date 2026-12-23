const FOLDERS = [
  'components/Alert',
  'components/ButtonsLanguage',
  'components/DateMessagePopover',
  'components/Markdown',
  'components/MessageAI',
  'components/MessageEvent',
  'components/MessageImage',
  'components/MessageLine',
  'components/MessageSkills',
  'components/MessageTimeline',
  'components/MessageUser',
  'components/Modal',
  'components/Tooltip',
  'controllers/App',
  'controllers/Background',
  'controllers/Chat',
  'controllers/ChatDisconnectWarning',
  'controllers/ChatForm',
  'controllers/ChatLoader',
  'controllers/FormContactSimple',
  'controllers/FormDefault',
];

/**
 * The components drawn before the tokens of client/src/styles/tokens.css, with colors and sizes of their own: ESLint
 * and stylelint let them be. A folder leaves the list once it is redrawn, and no other one joins it.
 */
export const BEFORE_TOKENS = FOLDERS.map((folder) => `client/src/${folder}/**`);
