import { io, Socket } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SERVER_URL || '';

export const socket: Socket = io(SOCKET_URL, {
  autoConnect: false,
  transports: ['websocket', 'polling'],
});

export function connect() {
  if (!socket.connected) {
    socket.connect();
  }
}

export function disconnect() {
  if (socket.connected) {
    socket.disconnect();
  }
}
