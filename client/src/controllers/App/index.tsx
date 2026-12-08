import { Provider } from 'jotai';

import Scene3D from 'src/components/Scene3D';
import StyleProvider from 'src/controllers/App/StyleProvider';

import Chat from '../Chat';
import { AppContainer } from './styles';

function App() {
  return (
    <AppContainer id="App">
      <Provider>
        <StyleProvider>
          <Scene3D />
          <Chat />
        </StyleProvider>
      </Provider>
    </AppContainer>
  );
}

export default App;
