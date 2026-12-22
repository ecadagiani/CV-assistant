import type { ReactNode } from 'react';

import axios from 'axios';
import { useStore } from 'jotai';
import { useEffect, useState } from 'react';

import { useWatchServerSilence } from 'src/chat/answerSilence';
import i18n from 'src/i18n';
import { conversationIdState, incognitoState, showAllConversationsState, userIdState } from 'src/store/chat';

import { connect, emitInitializeConversation, socket } from '../../services/socket';
import onSendResponseSocket from './onSendResponseSocket';
import onSendStreamSocket from './onSendStreamSocket';
import { SocketContext } from './socketContext';
import startSocket from './startSocket';

function SocketProvider({ children }: { children: ReactNode }) {
  const store = useStore();
  const [isConnected, setIsConnected] = useState(false);
  useWatchServerSilence();

  /** ***************
   * Listen for socket events
   **************** */
  useEffect(() => {
    const onConnect = () => {
      setIsConnected(true);
    };
    const onDisconnect = () => {
      setIsConnected(false);
    };
    const onSendResponses = (serverResponse: unknown) => onSendResponseSocket(store, serverResponse);
    const onSendStream = (payload: unknown) => {
      onSendStreamSocket(store, payload);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('send_responses', onSendResponses);
    socket.on('send_stream', onSendStream);

    // remove these listeners only, each with its handler
    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('send_responses', onSendResponses);
      socket.off('send_stream', onSendStream);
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
  return <SocketContext value={{ isConnected }}>{children}</SocketContext>;
}

export default SocketProvider;
