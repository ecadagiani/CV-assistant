import { Provider } from 'jotai';

import StyleProvider from 'src/controllers/App/StyleProvider';
import Background from 'src/controllers/Background';

import Chat from '../Chat';
import { AppContainer } from './styles';

function App() {
  return (
    <AppContainer id="App">
      <Provider>
        <StyleProvider>
          <Background />
          <Chat />
        </StyleProvider>
      </Provider>
    </AppContainer>
  );
}

export default App;
