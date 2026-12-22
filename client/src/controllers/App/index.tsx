import { Provider } from 'jotai';

import AppError from 'src/components/AppError';
import ErrorBoundary from 'src/components/ErrorBoundary';
import StyleProvider from 'src/controllers/App/StyleProvider';
import Background from 'src/controllers/Background';

import Chat from '../Chat';
import { AppContainer } from './styles';

function App() {
  return (
    <ErrorBoundary fallback={<AppError />}>
      <AppContainer id="App">
        <Provider>
          <StyleProvider>
            <Background />
            <Chat />
          </StyleProvider>
        </Provider>
      </AppContainer>
    </ErrorBoundary>
  );
}

export default App;
