import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import App from './app/App';
import { installConsoleEasterEgg } from './app/consoleEasterEgg';
import { reloadOnNewLink } from './app/reloadOnNewLink';
import './i18n';
import { reportCaughtError } from './services/reportCaughtError';
import './styles/tokens.css';
import './styles/fonts.css';
import './styles/reset.css';

installConsoleEasterEgg();
reloadOnNewLink();

const root = document.getElementById('root');
if (!root) throw new TypeError('index.html has no #root element');

createRoot(root, { onCaughtError: reportCaughtError }).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
