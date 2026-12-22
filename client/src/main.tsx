import React from 'react';
import ReactDOM from 'react-dom/client';

import App from './controllers/App';
import './i18n';
import { displayWelcomeMessage } from './services/console';
import { reportCaughtError } from './services/reportCaughtError';

import 'react-tooltip/dist/react-tooltip.css';
import 'swiper/css';
import 'swiper/css/navigation';
import 'swiper/css/pagination';

import './styles/tokens.css';
import './styles/fonts.css';
import './styles/reset.css';

displayWelcomeMessage();

const root = document.getElementById('root');
if (!root) throw new TypeError('index.html has no #root element');

ReactDOM.createRoot(root, { onCaughtError: reportCaughtError }).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
