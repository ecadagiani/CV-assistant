import type { ReactNode } from 'react';

import axios from 'axios';
import { useAtomValue, useStore } from 'jotai';
import { useEffect } from 'react';

import { useWatchServerSilence } from 'src/chat/answerSilence';
import { socketStatusState } from 'src/store/connection';

import { socket } from '../../services/socket';
import onSendResponseSocket from './onSendResponseSocket';
import onSendStreamSocket from './onSendStreamSocket';
import openConversation from './openConversation';
import { SocketContext } from './socketContext';

function SocketProvider({ children }: { children: ReactNode }) {
  const store = useStore();
  const isConnected = useAtomValue(socketStatusState) === 'up';
  useWatchServerSilence();

  /** ***************
   * Listen for socket events
   **************** */
  useEffect(() => {
    const onConnect = () => {
      store.set(socketStatusState, 'up');
    };
    const onDown = () => {
      store.set(socketStatusState, 'down');
    };
    const onSendResponses = (serverResponse: unknown) => onSendResponseSocket(store, serverResponse);
    const onSendStream = (payload: unknown) => {
      onSendStreamSocket(store, payload);
    };

    socket.on('connect', onConnect);
    socket.on('connect_error', onDown);
    socket.on('disconnect', onDown);
    socket.on('send_responses', onSendResponses);
    socket.on('send_stream', onSendStream);

    // remove these listeners only, each with its handler
    return () => {
      socket.off('connect', onConnect);
      socket.off('connect_error', onDown);
      socket.off('disconnect', onDown);
      socket.off('send_responses', onSendResponses);
      socket.off('send_stream', onSendStream);
    };
  }, [store]);

  /** ***************
   * Initialize the chat on mount
   **************** */
  useEffect(() => {
    const source = axios.CancelToken.source();
    void openConversation(store, source.token);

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
