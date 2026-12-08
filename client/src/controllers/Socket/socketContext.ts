import { createContext, useContext } from 'react';

type SocketContextValue = {
  isConnected: boolean;
};

const SocketContext = createContext<null | SocketContextValue>(null);

/**
 * Reads the state of the socket that SocketProvider gives.
 * @returns whether the socket is connected
 */
export function useSocketContext(): SocketContextValue {
  const context = useContext(SocketContext);
  if (!context) throw new Error('useSocketContext must be used within SocketProvider');
  return context;
}

export default SocketContext;
