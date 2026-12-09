import React from 'react';
import ReactDOM from 'react-dom/client';

import App from './controllers/App';

const root = document.getElementById('root');
if (!root) throw new TypeError('index.html has no #root element');

ReactDOM.createRoot(root).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
