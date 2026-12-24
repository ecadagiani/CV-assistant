import { Provider } from 'jotai';

import AppError from 'src/app/AppError';
import { useVisibleViewport } from 'src/hooks/useVisibleViewport';
import ErrorBoundary from 'src/ui/ErrorBoundary';

import Chat from './ChatPage';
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
