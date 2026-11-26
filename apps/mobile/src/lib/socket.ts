import type { ClientToServerEvents, ServerToClientEvents } from '@loopin/shared';
import { io, Socket } from 'socket.io-client';

export type LoopInSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let socketInstance: LoopInSocket | null = null;

export function connectSocket(baseUrl: string, token: string): LoopInSocket {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }

  socketInstance = io(baseUrl, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 8000,
  });

  return socketInstance;
}

export function getSocket(): LoopInSocket | null {
  return socketInstance;
}

export function disconnectSocket(): void {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}
