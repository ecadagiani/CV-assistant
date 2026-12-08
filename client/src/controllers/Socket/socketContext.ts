import { createContext } from 'react';

export const contextDefaultValue = {
  isConnected: false,
  reset: (): void => undefined,
};

const SocketContext = createContext(contextDefaultValue);

export default SocketContext;
