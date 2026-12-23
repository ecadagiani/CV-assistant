import { Provider } from 'jotai';

import AppError from 'src/components/AppError';
import ErrorBoundary from 'src/components/ErrorBoundary';
import { useVisibleViewport } from 'src/hooks/useVisibleViewport';

import Chat from '../Chat';
import { useApplyTheme } from './useApplyTheme';
import { useDocumentLanguage } from './useDocumentLanguage';

/** The page, and what it tells the browser: its theme, its language, its height. */
function Page() {
  useApplyTheme();
  useDocumentLanguage();
  useVisibleViewport();
  return <Chat />;
}

function App() {
  return (
    <ErrorBoundary fallback={<AppError />}>
      <Provider>
        <Page />
      </Provider>
    </ErrorBoundary>
  );
}

export default App;
