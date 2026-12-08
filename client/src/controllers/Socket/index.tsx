import type { ReactNode } from 'react';

import axios from 'axios';
import { useStore } from 'jotai';
import { useEffect, useMemo, useState } from 'react';

import i18n from 'src/i18n';
import { conversationIdState, incognitoState, showAllConversationsState, userIdState } from 'src/store/chat';

import { connect, emitInitializeConversation, socket } from '../../services/socket';
import onSendResponseSocket from './onSendResponseSocket';
import onSendStreamSocket from './onSendStreamSocket';
import SocketContext, { contextDefaultValue } from './socketContext';
import startSocket from './startSocket';

function SocketProvider({ children }: { children: ReactNode }) {
  const store = useStore();
  const [isConnected, setIsConnected] = useState(false);

  /** ***************
   * Listen for socket events
   **************** */
  useEffect(() => {
    socket.on('connect', () => {
      setIsConnected(true);
    });
    socket.on('disconnect', () => {
      setIsConnected(false);
    });

    socket.on('send_responses', (serverResponse) => onSendResponseSocket(store, serverResponse));
    socket.on('send_stream', (payload) => {
      onSendStreamSocket(store, payload);
    });

    return () => {
      socket.off('connect');
      socket.off('disconnect');
      socket.off('send_responses');
    };
  }, [store]);

  /** ***************
   * Initialize the chat on mount
   **************** */
  useEffect(() => {
    const source = axios.CancelToken.source();
    const incognitoMode = store.get(incognitoState);
    startSocket(
      store,
      {
        // call /api/start to get userId and conversationId, and old messages
        allConversations: store.get(showAllConversationsState),
        conversationId: store.get(conversationIdState),
        language: i18n.language,
        userId: store.get(userIdState),
      },
      source.token,
    )
      .then((data) => {
        // create a socket connection
        connect(data.userId, data.conversationId);
        // initialize the conversation
        socket.once('ready', () => {
          emitInitializeConversation(data.userId, data.conversationId, i18n.language, incognitoMode);
        });
      })
      .catch((err: unknown) => {
        console.error('initialize socket on mount', err);
      });

    // disconnect the socket on unmount and cancel the request
    return () => {
      source.cancel();
      socket.disconnect();
    };
  }, [store]);

  /** ***************
   * Provide the socket context
   **************** */
  const contextValue = useMemo(
    () => ({
      ...contextDefaultValue,
      isConnected,
    }),
    [isConnected],
  );
  // reset]);
  return <SocketContext.Provider value={contextValue}>{children}</SocketContext.Provider>;
}

export default SocketProvider;
